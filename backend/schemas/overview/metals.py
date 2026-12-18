"""GET /api/metals"""

from typing import Literal

from pydantic import AwareDatetime, BaseModel

from ..common import MetalCode, OverviewPeriod
from .common import _HistoryPoint, _IndicatorStatistics, _MonthlyPoint


# ================================ Вспомогательные схемы =================================


class _Metal(BaseModel):
    """Учётная цена драгоценного металла.

    code — химический символ металла в нижнем регистре.
    name — название металла.
    updated_at — время обновления файла цен с указанием часового пояса.
    unit — цена одного грамма в рублях.
    change_unit — единица абсолютного изменения цены.
    statistics — сводка за период. При отсутствии цен — null.
    history — все опубликованные цены за период в хронологическом порядке.
    monthly — последние доступные цены по месяцам.
    """

    code: MetalCode
    name: str
    updated_at: AwareDatetime
    unit: Literal["₽/г"]
    change_unit: Literal["₽/г"]
    statistics: _IndicatorStatistics | None
    history: list[_HistoryPoint]
    monthly: list[_MonthlyPoint]


# ==================================== Схемы ответов =====================================


class MetalsResponse(OverviewPeriod):
    """Ответ GET /api/metals за запрошенный период.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    data — цены золота, серебра, платины и палладия.
    """

    data: list[_Metal]
