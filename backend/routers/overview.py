"""Маршруты раздела «Обзор экономики»."""

from typing import Annotated

from fastapi import APIRouter, Query

from ..schemas import overview as schemas
from ..services import overview


router = APIRouter(tags=["Обзор экономики"])


@router.get("/macro", response_model=schemas.MacroResponse)
def get_macro(query: Annotated[schemas.OverviewPeriod, Query()]) -> schemas.MacroResponse:
    """Возвращает макроэкономические показатели.
    query — границы периода из строки запроса.
    """
    # 1. Передаём проверенные параметры в сервис.
    return overview.get_macro(query.start, query.end)


@router.get("/currencies", response_model=schemas.CurrenciesResponse)
def get_currencies(query: Annotated[schemas.OverviewPeriod, Query()]) -> schemas.CurrenciesResponse:
    """Возвращает курсы валют.
    query — границы периода из строки запроса.
    """
    # 1. Передаём проверенные параметры в сервис.
    return overview.get_currencies(query.start, query.end)


@router.get("/metals", response_model=schemas.MetalsResponse)
def get_metals(query: Annotated[schemas.OverviewPeriod, Query()]) -> schemas.MetalsResponse:
    """Возвращает учётные цены металлов.
    query — границы периода из строки запроса.
    """
    # 1. Передаём проверенные параметры в сервис.
    return overview.get_metals(query.start, query.end)
