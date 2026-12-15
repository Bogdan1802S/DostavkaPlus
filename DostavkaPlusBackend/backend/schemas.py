from datetime import date
from typing import Literal
from pydantic import BaseModel, Field, field_validator, ConfigDict
from typing import Annotated

Phone = Annotated[str, Field(pattern=r"^\+7 [0-9]{3} [0-9]{3}-[0-9]{2}-[0-9]{2}$")]


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
    password: str = Field(min_length=8, max_length=512)


class Registration(Credentials):
    name: str = Field(max_length=80)
    phone: Phone
    consent: Literal[True]

    @field_validator("name")
    @classmethod
    def valid_name(cls, value):
        if sum(c.isalpha() for c in value) < 2 or not all(
            c.isalpha() or c in " -'" for c in value
        ):
            raise ValueError()
        return value.strip()

    @field_validator("password")
    @classmethod
    def valid_password(cls, value):
        if not any(c in "0123456789" for c in value):
            raise ValueError()
        return value


class Item(BaseModel):
    product: int
    quantity: int = Field(ge=1, le=99, strict=True)


class Promo(BaseModel):
    code: str = Field(max_length=12)


class Checkout(BaseModel):
    address: str = Field(min_length=1, max_length=100)
    phone: Phone
    day: date
    hour: int = Field(ge=10, le=21, strict=True)
    comment: str = Field(default="", max_length=1000)
    total: int


class Payment(BaseModel):
    operation: str
    result: Literal["paid", "failed", "unknown", "retry", "verify"]


class Action(BaseModel):
    action: Literal["check", "assign", "start", "finish"]
    courier: int | None = None
