import secrets, hashlib, hmac, time, os
from datetime import datetime, timezone, timedelta
from fastapi import HTTPException
from sqlalchemy import select
from .models import User, Order, Product, Base, engine, Session, lock

FEE = int(os.getenv("DELIVERY_FEE", "15000"))
PROMO = os.getenv("PROMO", "PLUS10")
DISCOUNT = int(os.getenv("DISCOUNT", "10"))
CAPACITY = int(os.getenv("SLOT_CAPACITY", "2"))
STATES = ["Принят", "Собирается", "В пути", "Доставлен"]


def now():
    return datetime.now(timezone(timedelta(hours=3)))


def stamp():
    return now().strftime("%Y-%m-%d %H:%M:%S")


def require(ok, message="Действие недоступно", code=409):
    if not ok:
        raise HTTPException(code, message)


def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    return (
        salt
        + ":"
        + hashlib.scrypt(
            password.encode(),
            salt=bytes.fromhex(salt),
            n=2**15,
            r=8,
            p=1,
            maxmem=67108864,
        ).hex()
    )


def summary(db, user):
    items = []
    for key, q in user.cart.items():
        p = db.get(Product, int(key))
        items.append(dict(id=p.id, name=p.name, unit=p.unit, price=p.price, quantity=q))
    subtotal = sum(i["price"] * i["quantity"] for i in items)
    discount = subtotal * DISCOUNT // 100 if user.promo else 0
    fee = FEE if items else 0
    return dict(
        items=items,
        subtotal=subtotal,
        discount=discount,
        fee=fee,
        total=subtotal - discount + fee,
        promo=user.promo,
    )


def slots(db, day, exclude=None):
    current = now()
    booked = [
        o.hour
        for o in db.scalars(select(Order).where(Order.day == day))
        if o.id != exclude
        and (
            o.payment == "paid"
            or (o.payment in ("pending", "unknown") and o.expires > time.time())
        )
    ]
    return [
        h
        for h in range(10, 22)
        if (day, h) > (current.date().isoformat(), current.hour)
        and booked.count(h) < CAPACITY
    ]


def reserve(db, o):
    require(
        o.hour in slots(db, o.day, o.id), "Интервал недоступен. Выберите другое время"
    )
    o.operation = secrets.token_hex(20)
    o.payment = "pending"
    o.expires = int(time.time()) + 900


def visible(db, user):
    query = select(Order).order_by(Order.id.desc())
    if user.role == "client":
        query = query.where(Order.client == user.id)
    else:
        query = query.where(Order.payment == "paid")
        if user.role == "courier":
            query = query.where(Order.courier == user.id)
    return db.scalars(query).all()


def contact(u):
    return dict(id=u.id, name=u.name, phone=u.phone)


def serialize(db, o, role):
    data = {
        k: getattr(o, k)
        for k in (
            "id",
            "phone",
            "address",
            "comment",
            "day",
            "hour",
            "created",
            "delivered",
            "summary",
            "status",
            "payment",
            "check",
        )
    }
    data.update(
        customer=db.get(User, o.client).name,
        courier=contact(db.get(User, o.courier)) if o.courier else None,
    )
    if role == "client":
        data.update(operation=o.operation)
    if role == "operator":
        data.update(history=o.history)
    return data


def transition(o, index, actor):
    o.status = STATES[index]
    o.history = [
        *o.history,
        dict(status=o.status, at=stamp(), actor=actor, courier=o.courier),
    ]
    if index == 3:
        o.delivered = stamp()


def process(db, o, a, u):
    require(o.payment == "paid")
    if a.action in ("start", "finish"):
        require(u.role == "courier" and o.courier == u.id, "Нет доступа", 403)
        index = 2 if a.action == "start" else 3
        require(o.status == STATES[index - 1])
        transition(o, index, u.id)
        return
    require(u.role == "operator", "Нет доступа", 403)
    require(o.status == STATES[0])
    if a.action == "assign":
        require(o.check == "В наличии", "Сначала проверьте наличие")
    items = o.summary["items"]
    missing = [
        i["name"] for i in items if db.get(Product, i["id"]).stock < i["quantity"]
    ]
    o.check = "Нет: " + ", ".join(missing) if missing else "В наличии"
    if missing or a.action == "check":
        return
    courier = db.get(User, a.courier) if a.courier else None
    require(courier and courier.role == "courier", "Выберите курьера")
    require(
        not db.scalar(
            select(Order.id).where(
                Order.courier == courier.id,
                Order.day == o.day,
                Order.hour == o.hour,
                Order.delivered.is_(None),
            )
        ),
        "Курьер занят",
    )
    for i in items:
        db.get(Product, i["id"]).stock -= i["quantity"]
    o.courier = courier.id
    transition(o, 1, u.id)


def seed():
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        lock(db)
        if db.scalar(select(User.id)):
            return
        for i, (login, name, role) in enumerate(
            [
                ("client", "Анна С.", "client"),
                ("client2", "Олег Н.", "client"),
                ("operator", "Ирина В.", "operator"),
                ("courier", "Иван П.", "courier"),
                ("courier2", "Пётр К.", "courier"),
            ],
            1,
        ):
            db.add(
                User(
                    email=login + "@test.ru",
                    role=role,
                    name=name,
                    phone=f"+7 900 000-00-0{i}",
                    password=hash_password("Delivery1"),
                )
            )
        for i, (name, unit, price, category) in enumerate(
            [
                ("Яблоки", "1 кг", 129, 0),
                ("Молоко", "1 л", 89, 1),
                ("Хлеб белый", "400 г", 45, 2),
                ("Помидоры", "1 кг", 199, 0),
                ("Сыр «Российский»", "300 г", 175, 1),
                ("Бананы", "1 кг", 99, 0),
                ("Вода", "1,5 л", 49, 3),
                ("Рис", "1 кг", 119, 4),
            ],
            1,
        ):
            db.add(
                Product(
                    id=i,
                    category=[
                        "Овощи и фрукты",
                        "Молочные продукты",
                        "Хлеб и выпечка",
                        "Напитки",
                        "Бакалея",
                    ][category],
                    name=name,
                    unit=unit,
                    price=price * 100,
                    stock=0 if i == 6 else 200,
                )
            )
        db.flush()
        client, second, _, courier, *rest = db.scalars(
            select(User).order_by(User.id)
        ).all()
        client.cart = {"1": 2, "2": 1, "3": 4}
        for i, (owner, h, state) in enumerate(
            [(second, 11, 3), (client, 12, 2), (second, 14, 0), (client, 14, 0)], 1023
        ):
            second.cart = {"6" if i == 1025 else "4": 2}
            o = Order(
                id=i,
                client=owner.id,
                phone=owner.phone,
                address="Ростов-на-Дону, ул. Садовая, д. 10, кв. 5",
                day=(
                    now().date() + timedelta(days=-1 if state == 3 else 1)
                ).isoformat(),
                hour=h,
                created=stamp(),
                payment="paid",
                summary=summary(db, owner),
                history=[],
            )
            if state:
                o.courier = courier.id
            for j in range(state + 1):
                transition(o, j, None)
            db.add(o)
        second.cart = {}
        if engine.dialect.name == "postgresql":
            from sqlalchemy import text

            db.flush()
            for table in ("products", "orders"):
                db.execute(
                    text(
                        f"SELECT setval('{table}_id_seq',(SELECT max(id) FROM {table}))"
                    )
                )
        db.commit()


if __name__ == "__main__":
    seed()
