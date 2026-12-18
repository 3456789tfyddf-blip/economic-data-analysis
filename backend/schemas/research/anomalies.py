"""POST /api/research/anomalies"""

from typing import Literal

from pydantic import BaseModel, Field

from ..common import OverviewPeriod
from .common import _Code, _MonthlyValue, _Transform


# ================================ Вспомогательные схемы =================================


class _AnomalyStatistics(BaseModel):
    """Итоги поиска аномалий по уровням или месячным изменениям.

    mean — среднее исследуемых величин.
    std_dev — стандартное отклонение исследуемых величин.
    anomaly_count — число наблюдений, достигших порога по модулю Z-оценки.
    anomaly_percent — доля аномальных наблюдений в процентах.
    max_abs_z — наибольший модуль Z-оценки за период.

    Последние три поля равны null при нулевом стандартном отклонении.
    """

    mean: float
    std_dev: float = Field(ge=0)
    anomaly_count: int | None = Field(ge=0)
    anomaly_percent: float | None = Field(ge=0, le=100)
    max_abs_z: float | None = Field(ge=0)


class _AnomalyPoint(_MonthlyValue):
    """Результат проверки одного наблюдения на аномальность.

    month — месяц наблюдения в формате YYYY-MM.
    value — фактическое значение показателя.
    change — разность с предыдущим месяцем. Без предыдущего значения — null.
    z_score — отклонение от среднего в единицах стандартного отклонения.
    is_anomaly — достигает ли модуль Z-оценки заданного порога.
    direction — положение уровня или изменения относительно среднего.

    При нулевом стандартном отклонении z_score и is_anomaly равны null.
    """

    change: float | None
    z_score: float | None
    is_anomaly: bool | None
    direction: Literal["above", "below", "equal"]


# ==================================== Схемы запросов ====================================


class AnomaliesRequest(OverviewPeriod):
    """Параметры POST /api/research/anomalies.

    start — первый день периода включительно.
    end — последний день периода включительно.
    code — код исследуемого показателя.
    transform — поиск необычных уровней или резких месячных изменений.
    threshold — порог в стандартных отклонениях от 1 до 4 с шагом 0,1.
    """

    code: _Code
    transform: _Transform = "changes"
    threshold: float = Field(default=3.0, ge=1, le=4, multiple_of=0.1, strict=True)


# ==================================== Схемы ответов =====================================


class AnomaliesResponse(AnomaliesRequest):
    """Ответ POST /api/research/anomalies.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    code — код выбранного показателя.
    name — название показателя.
    unit — единица фактического значения.
    change_unit — единица месячного изменения.
    transform — уровни или месячные изменения.
    threshold — применённый порог в стандартных отклонениях.
    observations — число проверенных наблюдений.
    excluded — число наблюдений, исключённых из-за пропусков.
    statistics — сводка для карточек и пояснения под графиками.
    history — результаты проверки по месяцам для графиков и таблицы.
    """

    name: str
    unit: str
    change_unit: str
    observations: int = Field(ge=0)
    excluded: int = Field(ge=0)
    statistics: _AnomalyStatistics
    history: list[_AnomalyPoint]
