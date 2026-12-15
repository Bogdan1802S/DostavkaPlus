from contextlib import asynccontextmanager
from datetime import date
from typing import Literal
from fastapi import FastAPI, Request, Response, Depends
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
import time, secrets, hmac, hashlib
from sqlalchemy import delete, select
from .models import Login, database, Order, User, Product, lock
from .service import (
    seed,
    hash_password,
    now,
    stamp,
    reserve,
    slots,
    require,
    summary,
    transition,
    process,
    visible,
    serialize,
    contact,
    PROMO,
)
from . import schemas as s, payment
from .reports import report


@asynccontextmanager
async def lifespan(app):
    seed()
    yield


app = FastAPI(lifespan=lifespan)
attempts = {}


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"detail": "Проверьте формат и длину полей"}, 422)


@app.middleware("http")
async def protect(req, call_next):
    if req.method != "GET" and req.headers.get("X-Delivery") != "1":
        return JSONResponse({"detail": "Запрос отклонён"}, 403)
    response = await call_next(req)
    response.headers["Cache-Control"] = "no-store"
    return response


def digest(req):
    return hashlib.sha256(req.cookies.get("delivery", "").encode()).hexdigest()


def current(req: Request, db=Depends(database)):
    if req.method != "GET":
        lock(db)
    token = db.get(Login, digest(req))
    user = db.get(User, token.user) if token and token.expires > time.time() else None
    if req.url.path != "/api/state":
        require(user, "Войдите в систему", 401)
    return user


def client(user=Depends(current)):
    require(user.role == "client", "Нет доступа", 403)
    return user


@app.post("/api/register")
def register(data: s.Registration, db=Depends(database)):
    lock(db)
    email = data.email.lower()
    require(
        not db.scalar(select(User.id).where(User.email == email)),
        "Пользователь с таким email уже зарегистрирован",
    )
    db.add(
        User(
            name=data.name,
            email=email,
            phone=data.phone,
            password=hash_password(data.password),
            role="client",
        )
    )
    db.commit()


@app.post("/api/login")
def login(data: s.Credentials, req: Request, response: Response, db=Depends(database)):
    key = (req.client.host, data.email.lower())
    moment = time.time()
    attempts[key] = [t for t in attempts.get(key, []) if moment - t < 60]
    require(
        len(attempts[key]) < 10, "Слишком много попыток. Повторите через минуту", 429
    )
    attempts[key].append(moment)
    u = db.scalar(select(User).where(User.email == data.email.lower()))
    require(
        u
        and hmac.compare_digest(
            u.password, hash_password(data.password, u.password.split(":")[0])
        ),
        "Неверный email или пароль",
        401,
    )
    attempts[key].remove(moment)
    if not attempts[key]:
        attempts.pop(key, None)
    raw = secrets.token_urlsafe(32)
    db.execute(
        delete(Login).where((Login.id == digest(req)) | (Login.expires <= moment))
    )
    db.add(
        Login(
            id=hashlib.sha256(raw.encode()).hexdigest(),
            user=u.id,
            expires=int(moment) + 28800,
        )
    )
    db.commit()
    response.set_cookie(
        "delivery",
        raw,
        httponly=True,
        samesite="strict",
        secure=req.url.scheme == "https",
        max_age=28800,
    )
    return u.role


@app.post("/api/logout")
def logout(req: Request, response: Response, db=Depends(database)):
    db.execute(delete(Login).where(Login.id == digest(req)))
    db.commit()
    response.delete_cookie("delivery")


@app.get("/api/state")
def state(user=Depends(current), db=Depends(database), search: str = ""):
    result = dict(
        today=now().date().isoformat(),
        role=user.role if user else "guest",
        orders=[],
        products=[],
    )
    result["products"] = [
        dict(
            id=p.id,
            name=p.name,
            category=p.category,
            price=p.price,
            unit=p.unit,
            stock=p.stock,
        )
        for p in db.scalars(select(Product).order_by(Product.id))
        if search[:50].strip().casefold() in p.name.casefold()
    ]
    if user:
        result.update(
            user=contact(user),
            orders=[serialize(db, o, user.role) for o in visible(db, user)],
        )
        if user.role == "client":
            result.update(cart=summary(db, user))
        if user.role == "operator":
            result.update(
                couriers=[
                    contact(u)
                    for u in db.scalars(select(User).where(User.role == "courier"))
                ]
            )
    return result


def update_cart(db, user, key, q):
    cart = user.cart.copy()
    if q:
        p = db.get(Product, key)
        require(p and p.stock, "Нет в наличии")
        cart[str(key)] = q
    else:
        cart.pop(str(key), None)
    require(sum(cart.values()) <= 99, "В корзине может быть до 99 товаров")
    user.cart = cart
    if not cart:
        user.promo = ""
    db.commit()


@app.post("/api/cart")
def change(data: s.Item, u=Depends(client), db=Depends(database)):
    update_cart(db, u, data.product, data.quantity)


@app.delete("/api/cart/{key}")
def remove(key: int, u=Depends(client), db=Depends(database)):
    update_cart(db, u, key, 0)


@app.post("/api/promo")
def promo(data: s.Promo, u=Depends(client), db=Depends(database)):
    require(data.code.upper() in ("", PROMO), "Промокод недействителен")
    u.promo = data.code.upper()
    db.commit()


@app.get("/api/slots")
def available(day: date, u=Depends(client), db=Depends(database)):
    return slots(db, str(day))


@app.post("/api/checkout")
def checkout(data: s.Checkout, u=Depends(client), db=Depends(database)):
    bill = summary(db, u)
    require(
        u.cart and bill["total"] == data.total and data.address.strip(),
        "Проверьте адрес и корзину",
    )
    for old in visible(db, u):
        if old.payment == "unknown":
            require(False, "Сначала проверьте платёж в разделе «Мои заказы»")
        if old.payment == "pending":
            if (
                old.summary == bill
                and (old.day, old.hour, old.address, old.phone, old.comment)
                == (str(data.day), data.hour, data.address, data.phone, data.comment)
                and old.expires > time.time()
            ):
                return old.id
            old.payment = "failed"
    o = Order(
        client=u.id,
        created=stamp(),
        summary=bill,
        **data.model_dump(mode="json", exclude={"total"})
    )
    reserve(db, o)
    db.add(o)
    db.commit()
    return o.id


@app.post("/api/payment/{oid}")
def pay(oid: int, data: s.Payment, u=Depends(client), db=Depends(database)):
    o = db.get(Order, oid)
    require(o and o.client == u.id, "Нет доступа", 403)
    require(o.operation == data.operation, "Операция устарела")
    if o.payment == "paid":
        return "paid"
    if data.result == "verify":
        if o.payment == "unknown":
            o.payment = payment.reconcile(o.operation)
    elif data.result == "retry":
        require(
            o.payment == "failed"
            or (o.payment == "pending" and o.expires <= time.time())
        )
        require(
            o.summary == summary(db, u), "Корзина изменилась. Оформите заказ заново"
        )
        require(
            not any(
                x.payment in ("unknown", "pending") and x.id != oid
                for x in visible(db, u)
            ),
            "Завершите предыдущую оплату",
        )
        reserve(db, o)
    else:
        require(o.payment == "pending")
        payload, mac = payment.simulate(o, data.result)
        require(payment.confirmed(o, payload, mac), "Подтверждение отклонено")
        o.payment = payload[-1] if o.expires > time.time() else "failed"
        if o.payment == "paid":
            transition(o, 0, u.id)
            cart = u.cart.copy()
            for i in o.summary["items"]:
                key = str(i["id"])
                left = cart.get(key, 0) - i["quantity"]
                if left > 0:
                    cart[key] = left
                else:
                    cart.pop(key, None)
            u.cart = cart
            u.promo = ""
    db.commit()
    return o.payment


@app.post("/api/orders/{oid}")
def act(oid: int, data: s.Action, u=Depends(current), db=Depends(database)):
    o = db.get(Order, oid)
    require(o, "Заказ не найден", 404)
    process(db, o, data, u)
    db.commit()
    return o.check


@app.get("/api/report")
def download(
    start: date,
    end: date,
    fmt: Literal["pdf", "xlsx"],
    u=Depends(current),
    db=Depends(database),
):
    require(u.role == "operator", "Нет доступа", 403)
    require(0 <= (end - start).days < 31, "Выберите период до 31 дня")
    return report(db, visible(db, u), start, end, fmt)
