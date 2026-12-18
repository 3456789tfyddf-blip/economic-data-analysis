"""Статистика и история показателей обзора."""

import datetime as dt

from pydantic import BaseModel

from ..common import Month


# ================================ Вспомогательные схемы =================================


class _IndicatorStatistics(BaseModel):
    """Сводка по всем исходным наблюдениям за период.

    date — дата последнего наблюдения.
    first — первое доступное значение.
    last — последнее доступное значение.
    min — минимальное значение.
    max — максимальное значение.
    mean — среднее арифметическое.
    median — медиана.
    change — разность последнего и первого значений в единицах change_unit.
    change_percent — изменение в процентах к первому значению. Для ставки и при нулевой базе — null.
    """

    date: dt.date
    first: float
    last: float
    min: float
    max: float
    mean: float
    median: float
    change: float
    change_percent: float | None


class _HistoryPoint(BaseModel):
    """Исходное наблюдение для графика показателя.

    date — фактическая дата наблюдения.
    value — значение показателя на эту дату в единицах unit.
    """

    date: dt.date
    value: float


class _MonthlyPoint(_HistoryPoint):
    """Последнее доступное наблюдение месяца для таблицы месячной истории.

    date — фактическая дата последнего наблюдения в месяце.
    value — значение показателя на эту дату в единицах unit.
    month — месяц наблюдения в формате YYYY-MM.
    """

    month: Month
