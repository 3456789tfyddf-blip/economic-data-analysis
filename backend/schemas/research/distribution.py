"""POST /api/research/distribution"""

from pydantic import BaseModel, Field

from ..common import OverviewPeriod
from .common import _Code, _MonthlyValue


# ================================ Вспомогательные схемы =================================


class _DistributionStatistics(BaseModel):
    """Статистика фактических значений для карточек и диаграммы размаха.

    min — минимальное значение.
    q1 — первый квартиль, граница нижних 25 % наблюдений.
    median — медиана.
    q3 — третий квартиль, граница нижних 75 % наблюдений.
    max — максимальное значение.
    mean — среднее арифметическое.
    std_dev — стандартное отклонение месячных значений.
    """

    min: float
    q1: float
    median: float
    q3: float
    max: float
    mean: float
    std_dev: float = Field(ge=0)


class _HistogramBin(BaseModel):
    """Интервал гистограммы частот.

    lower — нижняя граница включительно.
    upper — верхняя граница, включённая только в последний интервал.
    count — число наблюдений в интервале.
    """

    lower: float
    upper: float
    count: int = Field(ge=0)


# ==================================== Схемы запросов ====================================


class DistributionRequest(OverviewPeriod):
    """Параметры POST /api/research/distribution.

    start — первый день периода включительно.
    end — последний день периода включительно.
    code — код показателя для распределения фактических значений.
    """

    code: _Code


# ==================================== Схемы ответов =====================================


class DistributionResponse(DistributionRequest):
    """Ответ POST /api/research/distribution.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    code — код выбранного показателя.
    name — название показателя.
    unit — единица измерения значений.
    observations — число месяцев со значением показателя.
    excluded — число месяцев без значения показателя.
    statistics — описательная статистика для карточек и диаграммы размаха.
    histogram — интервалы гистограммы и число значений в каждом.
    history — фактические месячные значения в хронологическом порядке.
    """

    name: str
    unit: str
    observations: int = Field(ge=0)
    excluded: int = Field(ge=0)
    statistics: _DistributionStatistics
    histogram: list[_HistogramBin] = Field(max_length=25)
    history: list[_MonthlyValue]
