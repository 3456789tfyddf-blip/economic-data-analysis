"""POST /api/research/lags"""

from typing import Self

from pydantic import BaseModel, Field, model_validator

from ..common import Month, OverviewPeriod
from .common import _Code, _Coefficient, _Method, _Transform


# ================================ Вспомогательные схемы =================================


class _LagPoint(BaseModel):
    """Пара наблюдений после сдвига второго ряда.

    x_month — месяц первого ряда на горизонтальной оси.
    y_month — соответствующий месяц второго ряда.
    x_value — фактический уровень первого показателя.
    y_value — фактический уровень второго показателя.
    x — стандартизованный уровень или изменение первого показателя.
    y — стандартизованный уровень или изменение второго показателя.
    """

    x_month: Month
    y_month: Month
    x_value: float
    y_value: float
    x: float
    y: float


class _LagResult(BaseModel):
    """Результат сопоставления рядов при одном сдвиге.

    lag — сдвиг в месяцах. При положительном значении второй ряд взят позже.
    coefficient — корреляция сопоставленных значений. Для постоянного ряда — null.
    observations — число сопоставленных пар.
    history — точки графика стандартизованных рядов.
    """

    lag: int = Field(ge=-12, le=12)
    coefficient: _Coefficient | None
    observations: int = Field(ge=3)
    history: list[_LagPoint]


# ==================================== Схемы запросов ====================================


class LagsRequest(OverviewPeriod):
    """Параметры POST /api/research/lags.

    start — первый день периода включительно.
    end — последний день периода включительно.
    x — код первого ряда, по которому отсчитываем время.
    y — код второго ряда, который сдвигаем относительно первого.
    method — метод корреляции Пирсона или Спирмена.
    transform — уровни или разности соседних календарных месяцев.
    max_lag — максимальный сдвиг в каждую сторону в месяцах.
    """

    x: _Code
    y: _Code
    method: _Method
    transform: _Transform
    max_lag: int = Field(ge=1, le=12, strict=True)

    @model_validator(mode="after")
    def validate_pair(self) -> Self:
        """Для лагового анализа нужны два разных показателя."""
        if self.x == self.y:
            raise ValueError("Выберите два разных показателя для лагового анализа.")
        return self


# ==================================== Схемы ответов =====================================


class LagsResponse(LagsRequest):
    """Ответ POST /api/research/lags для всех доступных сдвигов.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    x — код первого ряда.
    y — код сдвигаемого ряда.
    method — использованный метод корреляции.
    transform — уровни или месячные изменения.
    max_lag — запрошенный предел сдвига в месяцах.
    best_lag — сдвиг с наибольшей по модулю корреляцией или null, если она не определена.
    lags — результаты по возрастанию сдвига для всех лагов с тремя и более парами.
    """

    best_lag: int | None = Field(ge=-12, le=12)
    lags: list[_LagResult]
