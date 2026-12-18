"""GET /api/indicators"""

import datetime as dt
from typing import Literal

from pydantic import BaseModel

from .common import _Code


# ================================ Вспомогательные схемы =================================


class _Indicator(BaseModel):
    """Показатель в списке доступных рядов.

    code — код показателя для запросов.
    name — название в списке выбора.
    group — раздел справочника.
    unit — единица измерения. Для валют курс указан за одну единицу.
    available_from — дата первого наблюдения в файле.
    available_to — дата последнего наблюдения в файле.
    """

    code: _Code
    name: str
    group: Literal["macro", "currencies", "metals"]
    unit: str
    available_from: dt.date
    available_to: dt.date


# ==================================== Схемы ответов =====================================


class IndicatorsResponse(BaseModel):
    """Ответ GET /api/indicators.

    data — показатели макроэкономики, валют и металлов с доступными периодами.
    """

    data: list[_Indicator]
