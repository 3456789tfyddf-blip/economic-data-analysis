"""POST /api/banks/cluster"""

import datetime as dt
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from ..common import OverviewPeriod
from .common import _RegistrationNumber

_GroupCount = Annotated[int, Field(ge=2, le=5, strict=True)]


# ================================ Вспомогательные схемы =================================


class _BankCluster(BaseModel):
    """Группа банков со сходными активами и квартальной прибылью.

    group — номер группы для подписи и выбора цвета.
    count — число банков в группе.
    mean_assets — средние активы банков группы на конец квартала в млрд ₽.
    mean_profit — средняя квартальная прибыль банков группы в млрд ₽.
    banks — регистрационные номера участников для сопоставления с рейтингом.
    """

    group: int = Field(ge=1, le=5)
    count: int = Field(ge=1)
    mean_assets: float
    mean_profit: float
    banks: list[_RegistrationNumber] = Field(min_length=1)


# ==================================== Схемы запросов ====================================


class BankClusterRequest(OverviewPeriod):
    """Параметры POST /api/banks/cluster для группировки всех банков.

    start — первый день периода включительно.
    end — последний день периода включительно.
    k — число групп от двух до пяти.
    """

    k: _GroupCount


# ==================================== Схемы ответов =====================================


class BankClusterResponse(BankClusterRequest):
    """Ответ POST /api/banks/cluster с результатом группировки.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    k — запрошенное число групп.
    unit — единица измерения средних активов и прибыли.
    date — конец последнего подходящего квартала. Если такого квартала нет — null.
    data — состав и средние показатели каждой группы.
    """

    unit: Literal["млрд ₽"]
    date: dt.date | None
    data: list[_BankCluster]
