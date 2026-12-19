"""Маршруты раздела «Банковский сектор»."""

from typing import Annotated

from fastapi import APIRouter, Query

from ..schemas import banks as schemas
from ..services import banks


router = APIRouter(tags=["Банковский сектор"])


@router.get("/banks", response_model=schemas.BanksResponse)
def get_banks(query: Annotated[schemas.OverviewPeriod, Query()]) -> schemas.BanksResponse:
    """Возвращает рейтинг банков по активам.
    query — границы периода из строки запроса.
    """
    # 1. Передаём проверенные параметры в сервис.
    return banks.get_banks(query.start, query.end)


@router.get("/banks/series", response_model=schemas.BankSeriesResponse)
def get_bank_series(query: Annotated[schemas.BankSeriesRequest, Query()]) -> schemas.BankSeriesResponse:
    """Возвращает историю выбранных банков.
    query — границы периода и регистрационные номера банков из строки запроса.
    """
    # 1. Передаём проверенные параметры в сервис.
    return banks.get_bank_series(query.start, query.end, query.ids)


@router.post("/banks/cluster", response_model=schemas.BankClusterResponse)
def get_bank_clusters(request: schemas.BankClusterRequest) -> schemas.BankClusterResponse:
    """Возвращает группы банков по активам и прибыли.
    request — параметры расчёта из тела JSON.
    """
    # 1. Передаём проверенные параметры в сервис.
    return banks.get_bank_clusters(**request.model_dump())
