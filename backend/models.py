import os
from sqlalchemy import Column, Integer, String, JSON, ForeignKey, create_engine, text
from sqlalchemy.orm import declarative_base, Session

Base = declarative_base()
url = os.getenv("DATABASE_URL", "sqlite:///./delivery.db").replace(
    "postgresql://", "postgresql+psycopg://"
)
engine = create_engine(
    url, connect_args={"timeout": 20} if url.startswith("sqlite") else {}
)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String, unique=True)
    name = Column(String)
    phone = Column(String)
    password = Column(String)
    role = Column(String)
    cart = Column(JSON, default=dict)
    promo = Column(String, default="")


class Login(Base):
    __tablename__ = "sessions"
    id = Column(String, primary_key=True)
    user = Column(ForeignKey("users.id"))
    expires = Column(Integer)


class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True)
    category = Column(String)
    name = Column(String)
    unit = Column(String)
    price = Column(Integer)
    stock = Column(Integer)


class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True)
    client = Column(ForeignKey("users.id"))
    courier = Column(ForeignKey("users.id"))
    phone = Column(String)
    address = Column(String)
    comment = Column(String, default="")
    day = Column(String, index=True)
    hour = Column(Integer)
    created = Column(String)
    delivered = Column(String)
    summary = Column(JSON)
    status = Column(String)
    check = Column(String)
    payment = Column(String)
    operation = Column(String, unique=True)
    expires = Column(Integer)
    history = Column(JSON, default=list)


def database():
    with Session(engine, expire_on_commit=False) as db:
        yield db


def lock(db):
    # Serialize read-modify-write transactions, including the last slot.
    db.execute(
        text(
            "BEGIN IMMEDIATE"
            if engine.dialect.name == "sqlite"
            else "SELECT pg_advisory_xact_lock(41753)"
        )
    )
