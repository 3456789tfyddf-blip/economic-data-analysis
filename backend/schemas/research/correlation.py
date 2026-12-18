"""POST /api/research/correlation"""

from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from ..common import Month
from .common import _Code, _Coefficient, _Method, _Transform
from .comparison import ComparisonRequest


# ================================ Вспомогательные схемы =================================


class _CorrelationPair(BaseModel):
    """Связь двух показателей для таблицы пар и диаграммы рассеяния.

    x — код первого показателя.
    y — код второго показателя.
    coefficient — коэффициент корреляции. Для постоянного ряда — null.
    direction — знак связи, близость к нулю или отсутствие определённого коэффициента.
    """

    x: _Code
    y: _Code
    coefficient: _Coefficient | None
    direction: Literal["positive", "negative", "near_zero", "undefined"]


class _CorrelationPoint(BaseModel):
    """Координаты наблюдений за один месяц для любой пары из матрицы.

    month — общий месяц в формате YYYY-MM.
    Остальные поля названы по кодам из codes и содержат уровни или месячные разности.
    """

    model_config = ConfigDict(extra="allow")

    month: Month
    __pydantic_extra__: dict[str, float] = Field(init=False)


# ==================================== Схемы запросов ====================================


class CorrelationRequest(ComparisonRequest):
    """Параметры POST /api/research/correlation.

    start — первый день периода включительно.
    end — последний день периода включительно.
    codes — коды показателей в порядке строк и столбцов матрицы.
    method — метод корреляции Пирсона или Спирмена.
    transform — уровни или разности соседних наблюдений общей выборки.
    """

    method: _Method
    transform: _Transform


# ==================================== Схемы ответов =====================================


class CorrelationResponse(CorrelationRequest):
    """Ответ POST /api/research/correlation.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    codes — порядок показателей по обеим осям матрицы.
    method — использованный метод корреляции.
    transform — уровни или разности соседних наблюдений общей выборки.
    observations — число общих наблюдений после преобразования.
    excluded — число месяцев, исключённых из-за пропусков.
    matrix — матрица коэффициентов. Неопределённые значения равны null.
    pairs — пары показателей по убыванию модуля корреляции.
    history — координаты для диаграмм рассеяния по месяцам.
    """

    observations: int = Field(ge=4)
    excluded: int = Field(ge=0)
    matrix: list[list[_Coefficient | None]]
    pairs: list[_CorrelationPair]
    history: list[_CorrelationPoint]

    @model_validator(mode="after")
    def validate_series(self) -> Self:
        """Сверяем размер матрицы и состав месячных наблюдений со списком рядов."""
        codes = set(self.codes)
        if len(self.matrix) != len(codes) or any(len(row) != len(codes) for row in self.matrix):
            raise ValueError("Размер матрицы должен соответствовать числу показателей.")
        if any(set(point.model_extra or {}) != codes for point in self.history):
            raise ValueError("Коды показателей в каждом месяце должны совпадать со списком codes.")
        return self
