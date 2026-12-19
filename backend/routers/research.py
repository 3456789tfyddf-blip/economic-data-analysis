"""Маршруты раздела «Исследования»."""

from fastapi import APIRouter

from ..schemas import research as schemas
from ..services import research


router = APIRouter(tags=["Исследования"])


@router.get("/indicators", response_model=schemas.IndicatorsResponse)
def get_indicators() -> schemas.IndicatorsResponse:
    """Возвращает справочник показателей."""
    # 1. Получаем доступные ряды и границы их истории.
    return research.get_indicators()


@router.post("/research/comparison", response_model=schemas.ComparisonResponse)
def get_comparison(request: schemas.ComparisonRequest) -> schemas.ComparisonResponse:
    """Возвращает сравнение динамики рядов.
    request — параметры расчёта из тела JSON.
    """
    # 1. Передаём проверенные параметры в сервис.
    return research.get_comparison(**request.model_dump())


@router.post("/research/correlation", response_model=schemas.CorrelationResponse)
def get_correlation(request: schemas.CorrelationRequest) -> schemas.CorrelationResponse:
    """Возвращает матрицу корреляций, пары и точки диаграммы.
    request — параметры расчёта из тела JSON.
    """
    # 1. Передаём проверенные параметры в сервис.
    return research.get_correlation(**request.model_dump())


@router.post("/research/distribution", response_model=schemas.DistributionResponse)
def get_distribution(request: schemas.DistributionRequest) -> schemas.DistributionResponse:
    """Возвращает распределение месячных значений.
    request — параметры расчёта из тела JSON.
    """
    # 1. Передаём проверенные параметры в сервис.
    return research.get_distribution(**request.model_dump())


@router.post("/research/lags", response_model=schemas.LagsResponse)
def get_lags(request: schemas.LagsRequest) -> schemas.LagsResponse:
    """Возвращает корреляции по календарным сдвигам.
    request — параметры расчёта из тела JSON.
    """
    # 1. Передаём проверенные параметры в сервис.
    return research.get_lags(**request.model_dump())


@router.post("/research/anomalies", response_model=schemas.AnomaliesResponse)
def get_anomalies(request: schemas.AnomaliesRequest) -> schemas.AnomaliesResponse:
    """Возвращает результаты поиска аномалий.
    request — параметры расчёта из тела JSON.
    """
    # 1. Передаём проверенные параметры в сервис.
    return research.get_anomalies(**request.model_dump())
