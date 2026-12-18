"""Общие типы показателей и границы периода."""

import datetime as dt
from typing import Annotated, Literal, Self

from pydantic import BaseModel, Field, model_validator

Month = Annotated[str, Field(pattern=r"^[0-9]{4}-(0[1-9]|1[0-2])$")]
MacroCode = Literal["rate", "m2", "loan", "dep"]
CurrencyCode = Literal["usd", "eur", "cny", "gbp", "kzt", "kgs", "byn", "uzs", "jpy", "aed", "try", "inr"]
MetalCode = Literal["au", "ag", "pt", "pd"]


# ==================================== Схемы запросов ====================================


class OverviewPeriod(BaseModel):
    """Параметры периода для запросов обзора экономики.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    """

    start: dt.date
    end: dt.date

    @model_validator(mode="after")
    def validate_period(self) -> Self:
        """Разрешаем выбрать один день, если обе даты совпадают."""
        if self.start > self.end:
            raise ValueError("Дата начала периода не может быть позже даты окончания.")
        return self
