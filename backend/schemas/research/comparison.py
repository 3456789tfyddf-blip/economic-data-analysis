"""POST /api/research/comparison"""

from pydantic import BaseModel, Field, field_validator

from ..common import OverviewPeriod
from .common import _Code, _MonthlyValue


# ================================ Вспомогательные схемы =================================


class _ComparisonStatistics(BaseModel):
    """Итоги сравнения одного ряда за общий период.

    first — значение за первый общий месяц.
    last — значение за последний общий месяц.
    index — итоговый индекс при начальном значении 100.
    change_percent — изменение в процентах к первому месяцу.
    """

    first: float
    last: float
    index: float
    change_percent: float


class _ComparisonPoint(_MonthlyValue):
    """Точка графика для обеих шкал сравнения.

    month — общий месяц наблюдения.
    value — фактическое значение для подсказки.
    index — индекс относительно первого месяца с базой 100.
    change_percent — изменение в процентах с первого месяца.
    """

    index: float
    change_percent: float


class _ComparisonSeries(BaseModel):
    """Динамика одного из сравниваемых показателей.

    code — код показателя.
    name — название для таблицы и легенды.
    unit — единица фактических значений.
    statistics — итоговые значения для строки таблицы.
    history — точки графика по общим месяцам в хронологическом порядке.
    """

    code: _Code
    name: str
    unit: str
    statistics: _ComparisonStatistics
    history: list[_ComparisonPoint]


# ==================================== Схемы запросов ====================================


class ComparisonRequest(OverviewPeriod):
    """Параметры POST /api/research/comparison.

    start — первый день периода включительно.
    end — последний день периода включительно.
    codes — от двух до пяти разных кодов показателей в порядке выбора.
    """

    codes: list[_Code] = Field(min_length=2, max_length=5)

    @field_validator("codes")
    @classmethod
    def validate_codes(cls, codes: list[_Code]) -> list[_Code]:
        """Проверяем уникальность кодов, сохраняя порядок рядов."""
        if len(set(codes)) != len(codes):
            raise ValueError("Коды показателей не должны повторяться.")
        return codes


# ==================================== Схемы ответов =====================================


class ComparisonResponse(OverviewPeriod):
    """Ответ POST /api/research/comparison.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    observations — число месяцев со значениями всех выбранных показателей.
    excluded — число месяцев, исключённых из-за пропусков.
    data — статистика и месячная динамика каждого ряда.
    """

    observations: int = Field(ge=5)
    excluded: int = Field(ge=0)
    data: list[_ComparisonSeries] = Field(min_length=2, max_length=5)
