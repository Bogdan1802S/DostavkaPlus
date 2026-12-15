from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from pypdf import PdfReader
import pytest
from sqlalchemy import create_engine
from backend import main, models, service


@pytest.fixture(autouse=True)
def database(monkeypatch):
    with TemporaryDirectory() as folder:
        engine = create_engine("sqlite:///" + str(Path(folder) / "test.db"))
        monkeypatch.setattr(models, "engine", engine)
        monkeypatch.setattr(service, "engine", engine)
        try:
            service.seed()
            yield
        finally:
            engine.dispose()


def session(name=None):
    c = TestClient(main.app, headers={"X-Delivery": "1"})
    if name:
        assert c.post(
            "/api/login", json=dict(email=name + "@test.ru", password="Delivery1")
        ).is_success
    return c


def state(c):
    return c.get("/api/state").json()


def order(c, oid):
    return next(o for o in state(c)["orders"] if o["id"] == oid)


def tomorrow():
    return str(service.now().date() + timedelta(days=1))


def details(c):
    return dict(
        phone="+7 900 000-00-01",
        address="Дом 1",
        day=tomorrow(),
        hour=18,
        total=state(c)["cart"]["total"],
    )


def checkout(c):
    return c.post("/api/checkout", json=details(c)).json()


def pay(c, oid, result):
    return c.post(
        f"/api/payment/{oid}",
        json=dict(operation=order(c, oid)["operation"], result=result),
    )


def act(c, oid, action, courier=None):
    return c.post(f"/api/orders/{oid}", json=dict(action=action, courier=courier))


def test_registration_and_permissions():
    c = session()
    body = dict(
        name="Ян",
        email="client@test.ru",
        phone="+7 900 000-00-01",
        password="abcdefg1",
        consent=True,
    )
    assert c.post("/api/register", json=body).status_code == 409
    body.update(email="new@test.ru")
    for field, value in [
        ("name", "Я"),
        ("password", "abcdef1"),
        ("password", "abcdefgh"),
        ("phone", "1234567890"),
        ("consent", False),
        ("role", "operator"),
        ("email", "abc"),
    ]:
        assert c.post("/api/register", json={**body, field: value}).status_code == 422
    assert c.post("/api/register", json=body).is_success
    assert c.post("/api/cart", json=dict(product=1, quantity=1)).status_code == 401
    c = session("client2")
    assert all(o["id"] != 1024 for o in state(c)["orders"])
    assert act(c, 1024, "finish").status_code == 403
    token = c.cookies.get("delivery")
    c.post("/api/logout")
    c.cookies.set("delivery", token)
    assert state(c)["role"] == "guest"


def test_cart():
    c = session("client")
    assert state(c)["cart"]["subtotal"] == 52700
    assert len(c.get("/api/state", params={"search": "молоко"}).json()["products"]) == 1
    for n in [0, 100, 95]:
        assert not c.post("/api/cart", json=dict(product=1, quantity=n)).is_success
    assert c.post("/api/cart", json=dict(product=1, quantity=3)).is_success
    assert state(c)["cart"]["subtotal"] == 65600
    assert c.post("/api/promo", json=dict(code="PLUS10")).is_success
    assert state(c)["cart"]["total"] == 74040
    for i in [1, 2, 3]:
        c.delete(f"/api/cart/{i}")
    assert state(c)["cart"]["total"] == 0
    assert not c.post("/api/cart", json=dict(product=6, quantity=1)).is_success


def test_payment_and_delivery():
    c, op, k, other = map(session, ["client", "operator", "courier", "courier2"])
    for field, value in [
        ("address", "x" * 101),
        ("address", " "),
        ("hour", 22),
        ("hour", 14),
        ("day", "2000-01-01"),
        ("total", 1),
    ]:
        assert not c.post("/api/checkout", json={**details(c), field: value}).is_success
    oid = checkout(c)
    assert oid == checkout(c)
    assert pay(c, oid, "unknown").json() == "unknown"
    assert not pay(c, oid, "retry").is_success
    assert pay(c, oid, "verify").json() == "failed"
    assert pay(c, oid, "retry").is_success
    assert pay(c, oid, "failed").is_success
    assert state(c)["cart"]["total"] == 67700
    assert pay(c, oid, "retry").is_success
    assert pay(c, oid, "paid").is_success
    assert pay(c, oid, "paid").is_success
    assert state(c)["cart"]["total"] == 0
    assert not act(op, oid, "assign", 4).is_success
    assert act(op, oid, "check").json() == "В наличии"
    with ThreadPoolExecutor(2) as pool:
        results = list(
            pool.map(lambda _: act(op, oid, "assign", 4).status_code, range(2))
        )
    assert sorted(results) == [200, 409]
    assert state(c)["products"][0]["stock"] == 198
    assert not act(k, oid, "finish").is_success
    assert not act(other, oid, "start").is_success
    assert act(k, oid, "start").is_success
    assert act(k, oid, "finish").is_success
    assert not act(k, oid, "finish").is_success
    for person in [c, k, op]:
        o = order(person, oid)
        assert (
            o["status"] == "Доставлен"
            and o["summary"]["total"] == 67700
            and o["delivered"]
        )
    assert act(op, 1025, "check").json().startswith("Нет:")
    assert not act(op, 1025, "assign", 4).is_success
    assert order(op, 1025)["status"] == "Принят"
    query = f"/api/report?start={tomorrow()}&end={tomorrow()}&fmt="
    assert c.get(query + "pdf").status_code == 403
    pdf = PdfReader(BytesIO(op.get(query + "pdf").content)).pages[0].extract_text()
    excel = str(
        list(load_workbook(BytesIO(op.get(query + "xlsx").content)).active.values)
    )
    for content in [pdf, excel]:
        assert (
            all(t in content for t in (str(oid), "Иван П.", "Да"))
            and "Дом 1" not in content
            and "+7" not in content
        )


def test_last_slot(monkeypatch):
    monkeypatch.setattr(service, "CAPACITY", 1)
    clients = [session("client"), session("client2")]
    clients[1].post("/api/cart", json=dict(product=1, quantity=1))
    with ThreadPoolExecutor(2) as pool:
        results = list(
            pool.map(
                lambda c: c.post("/api/checkout", json=details(c)).status_code, clients
            )
        )
    assert sorted(results) == [200, 409]
