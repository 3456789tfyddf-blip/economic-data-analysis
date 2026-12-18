"""GET /api/currencies"""

from typing import Literal

from pydantic import AwareDatetime, BaseModel, Field

from ..common import CurrencyCode, OverviewPeriod
from .common import _HistoryPoint, _IndicatorStatistics, _MonthlyPoint


# ================================ Вспомогательные схемы =================================


class _CurrencyStatistics(_IndicatorStatistics):
    """Сводка по курсу за единицу валюты и значения карточки за номинал.

    date — дата последней котировки.
    first — первый курс за единицу.
    last — последний курс за единицу.
    min — минимальный курс за единицу.
    max — максимальный курс за единицу.
    mean — среднее арифметическое курсов за единицу.
    median — медиана курсов за единицу.
    change — изменение курса за единицу в рублях.
    change_percent — изменение в процентах к первому курсу.
    last_per_nominal — последний курс за номинал.
    min_per_nominal — минимальный курс за номинал.
    max_per_nominal — максимальный курс за номинал.
    change_per_nominal — изменение курса за номинал в рублях.
    """

    last_per_nominal: float
    min_per_nominal: float
    max_per_nominal: float
    change_per_nominal: float


class _Currency(BaseModel):
    """Курс иностранной валюты к рублю.

    code — буквенный код валюты.
    name — название валюты.
    updated_at — время обновления файла котировок с указанием часового пояса.
    unit — единица измерения курса.
    change_unit — единица абсолютного изменения курса.
    nominal — число единиц валюты в последней котировке. Без котировок — null.
    statistics — сводка за период. При отсутствии котировок — null.
    history — курсы за один и тот же номинал для всех дат графика.
    monthly — последние курсы за единицу валюты по месяцам.
    """

    code: CurrencyCode
    name: str
    updated_at: AwareDatetime
    unit: Literal["₽"]
    change_unit: Literal["₽"]
    nominal: int | None = Field(gt=0)
    statistics: _CurrencyStatistics | None
    history: list[_HistoryPoint]
    monthly: list[_MonthlyPoint]


# ==================================== Схемы ответов =====================================


class CurrenciesResponse(OverviewPeriod):
    """Ответ GET /api/currencies за запрошенный период.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    data — курсы валют, сводки и месячная история.
    """

    data: list[_Currency]
