"""GET /api/banks/series"""

import datetime as dt
from typing import Literal

from pydantic import AwareDatetime, BaseModel, Field, field_validator

from ..common import OverviewPeriod
from .common import _RegistrationNumber


# ================================ Вспомогательные схемы =================================


class _BankQuarter(BaseModel):
    """Показатели банка за один квартал для трёх графиков сравнения.

    date — последний день отчётного квартала.
    assets — активы на конец квартала в млрд ₽.
    capital — капитал на конец квартала в млрд ₽.
    profit — прибыль за квартал в млрд ₽. Отрицательное значение означает убыток.
    """

    date: dt.date
    assets: float
    capital: float
    profit: float


class _BankSeries(BaseModel):
    """Квартальная история одного банка.

    registration_number — регистрационный номер банка в ЦБ.
    name — название банка для легенды графиков.
    updated_at — время обновления файла банка с указанием часового пояса.
    history — кварталы в хронологическом порядке.
    """

    registration_number: _RegistrationNumber
    name: str
    updated_at: AwareDatetime
    history: list[_BankQuarter]


# ==================================== Схемы запросов ====================================


class BankSeriesRequest(OverviewPeriod):
    """Параметры GET /api/banks/series для сравнения банков.

    start — первый день периода включительно.
    end — последний день периода включительно.
    ids — от двух до пяти разных регистрационных номеров в порядке выбора.
    """

    ids: list[_RegistrationNumber] = Field(min_length=2, max_length=5)

    @field_validator("ids")
    @classmethod
    def validate_ids(cls, ids: list[str]) -> list[str]:
        """Проверяем уникальность номеров, сохраняя порядок банков."""
        if len(set(ids)) != len(ids):
            raise ValueError("Регистрационные номера банков не должны повторяться.")
        return ids


# ==================================== Схемы ответов =====================================


class BankSeriesResponse(OverviewPeriod):
    """Ответ GET /api/banks/series с данными для сравнения.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    unit — единица измерения банковских показателей.
    data — квартальные ряды выбранных банков.
    """

    unit: Literal["млрд ₽"]
    data: list[_BankSeries]
