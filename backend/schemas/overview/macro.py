"""GET /api/macro"""

from typing import Literal

from pydantic import AwareDatetime, BaseModel

from ..common import MacroCode, OverviewPeriod
from .common import _HistoryPoint, _IndicatorStatistics, _MonthlyPoint


# ================================ Вспомогательные схемы =================================


class _MacroIndicator(BaseModel):
    """Макроэкономический показатель для карточки, графика и таблиц обзора.

    code — код ключевой ставки, денежной массы М2, кредитов или депозитов.
    name — название показателя для отображения в интерфейсе.
    updated_at — дата и время обновления файла показателя с указанием часового пояса.
    unit — единица измерения значений показателя.
    change_unit — единица абсолютного изменения. Для ключевой ставки это процентные пункты.
    statistics — сводка за период. При отсутствии наблюдений — null.
    history — все наблюдения за период в хронологическом порядке с исходным шагом.
    monthly — последние наблюдения месяцев, конец которых входит в запрошенный период.
    """

    code: MacroCode
    name: str
    updated_at: AwareDatetime
    unit: Literal["%", "трлн ₽"]
    change_unit: Literal["п. п.", "трлн ₽"]
    statistics: _IndicatorStatistics | None
    history: list[_HistoryPoint]
    monthly: list[_MonthlyPoint]


# ==================================== Схемы ответов =====================================


class MacroResponse(OverviewPeriod):
    """Ответ GET /api/macro за запрошенный период.

    start — первый день запрошенного периода включительно.
    end — последний день запрошенного периода включительно.
    data — ключевая ставка, денежная масса М2, кредиты и депозиты.
    """

    data: list[_MacroIndicator]
