"""Общие типы и месячные наблюдения для исследований."""

from typing import Annotated, Literal

from pydantic import BaseModel, Field

from ..common import CurrencyCode, MacroCode, MetalCode, Month

_Code = MacroCode | CurrencyCode | MetalCode
_Method = Literal["pearson", "spearman"]
_Transform = Literal["levels", "changes"]
_Coefficient = Annotated[float, Field(ge=-1, le=1)]


# ================================ Вспомогательные схемы =================================


class _MonthlyValue(BaseModel):
    """Наблюдение с месячным шагом.

    month — месяц наблюдения в формате YYYY-MM.
    value — фактическое значение показателя за месяц.
    """

    month: Month
    value: float
