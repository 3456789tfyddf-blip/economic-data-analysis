"""GET /api/banks"""

import datetime as dt
from typing import Literal

from pydantic import AwareDatetime, BaseModel, Field

from ..common import OverviewPeriod
from .common import _RegistrationNumber


# ================================ Вспомогательные схемы =================================


class _BankRank(BaseModel):
    """Строка рейтинга банков по активам.

    rank — место банка по убыванию активов.
    registration_number — регистрационный номер банка в ЦБ.
    name — название банка.
    updated_at — время обновления файла банка с указанием часового пояса.
    assets — активы на конец квартала в млрд ₽.
    capital — капитал на конец квартала в млрд ₽.
    profit — прибыль после налогообложения за отдельный квартал в млрд ₽.
    """

    rank: int = Field(ge=1)
    registration_number: _RegistrationNumber
    name: str
    updated_at: AwareDatetime
    assets: float
    capital: float
    profit: float


# ==================================== Схемы ответов =====================================


class BanksResponse(OverviewPeriod):
    """Ответ GET /api/banks с рейтингом по активам.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    unit — единица измерения банковских показателей.
    date — конец последнего подходящего квартала. Если такого квартала нет — null.
    data — банки по убыванию активов.
    """

    unit: Literal["млрд ₽"]
    date: dt.date | None
    data: list[_BankRank]
