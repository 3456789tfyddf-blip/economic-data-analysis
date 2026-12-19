"""Подготовка показателей для страницы «Обзор экономики»."""

import statistics
from calendar import monthrange
from datetime import date
from typing import get_args

from ..schemas.common import CurrencyCode, MacroCode, MetalCode
from ..schemas.overview.common import _HistoryPoint, _IndicatorStatistics, _MonthlyPoint
from ..schemas.overview.currencies import CurrenciesResponse, _Currency, _CurrencyStatistics
from ..schemas.overview.macro import MacroResponse, _MacroIndicator
from ..schemas.overview.metals import MetalsResponse, _Metal
from .data import filter_history, read_json


def calculate_statistics(
    history: list[_HistoryPoint],
    calculate_percent: bool = True,
) -> _IndicatorStatistics | None:
    """Рассчитывает сводку по всем исходным наблюдениям выбранного периода.
    history — наблюдения от старых к новым в единицах измерения показателя.
    calculate_percent — рассчитывать ли относительное изменение в процентах.
    Возвращает статистику для карточки и таблицы или None для пустой истории.
    """
    # 1. Без наблюдений сводку не формируем.
    if not history:
        return None
    # 2. Извлекаем значения и определяем границы изменения за период.
    values = [point.value for point in history]
    first, last = values[0], values[-1]
    change = last - first
    # 3. Рассчитываем процентное изменение только при ненулевой базе.
    change_percent = change / first * 100 if calculate_percent and first != 0 else None
    # 4. Собираем сводку по всем наблюдениям без округления.
    return _IndicatorStatistics(
        date=history[-1].date,
        first=first,
        last=last,
        min=min(values),
        max=max(values),
        mean=statistics.mean(values),
        median=statistics.median(values),
        change=change,
        change_percent=change_percent,
    )


def build_monthly_history(
    history: list[_HistoryPoint],
    end: date,
) -> list[_MonthlyPoint]:
    """Формирует месячную историю по последним доступным наблюдениям.
    history — наблюдения за выбранный период от старых к новым.
    end — последний день запрошенного периода включительно.
    Возвращает по одной точке за каждый завершённый месяц с наблюдениями.
    """
    # 1. Если последний месяц неполный, исключаем его с первого числа.
    incomplete_month = end.replace(day=1) if end.day < monthrange(end.year, end.month)[1] else None
    # 2. Сохраняем последнее наблюдение каждого месяца в порядке поступления.
    monthly: dict[str, _HistoryPoint] = {}
    for point in history:
        if point.date > end or (incomplete_month and point.date >= incomplete_month):
            break
        month = point.date.strftime("%Y-%m")
        monthly[month] = point
    # 3. Для каждой строки сохраняем фактическую дату и значение наблюдения.
    return [
        _MonthlyPoint(month=month, date=point.date, value=point.value)
        for month, point in monthly.items()
    ]


def get_macro(start: date, end: date) -> MacroResponse:
    """Собирает данные для GET /api/macro за выбранный период.
    start — первый день периода включительно.
    end — последний день периода включительно.
    Возвращает статистику и историю ключевой ставки, М2, кредитов и депозитов.
    """
    # 1. Читаем файлы в порядке кодов, перечисленных в MacroCode.
    indicators = []
    for code in get_args(MacroCode):
        source = read_json(code)
        data = source["data"]
        # 2. Отбираем наблюдения за запрошенный период.
        rows = filter_history(data["history"], start, end)
        # 3. Ставку оставляем в процентах, денежные суммы переводим из рублей в трлн ₽.
        is_rate = code == "rate"
        divisor = 1 if is_rate else 1_000_000_000_000
        history = [
            _HistoryPoint(date=row["date"], value=row["value"] / divisor)
            for row in rows
        ]
        # 4. Считаем статистику по всей истории и отдельно формируем месячную таблицу.
        indicator = _MacroIndicator(
            code=code,
            name=data["name"],
            updated_at=source["updated_at"],
            unit="%" if is_rate else "трлн ₽",
            change_unit="п. п." if is_rate else "трлн ₽",
            statistics=calculate_statistics(history, calculate_percent=not is_rate),
            history=history,
            monthly=build_monthly_history(history, end),
        )
        indicators.append(indicator)
    # 5. Возвращаем все четыре показателя с исходными границами периода.
    return MacroResponse(start=start, end=end, data=indicators)


def get_currencies(start: date, end: date) -> CurrenciesResponse:
    """Собирает данные для GET /api/currencies за выбранный период.
    start — первый день периода включительно.
    end — последний день периода включительно.
    Возвращает сводку и месячные курсы за единицу, а для карточек и графиков — за номинал.
    """
    # 1. Читаем котировки каждой валюты и оставляем только запрошенный период.
    currencies = []
    for code in get_args(CurrencyCode):
        source = read_json(code)
        data = source["data"]
        rows = filter_history(data["history"], start, end)
        # 2. Для всего графика берём номинал последней котировки за период.
        nominal = rows[-1]["nominal"] if rows else None
        # 3. Считаем статистику и месячную историю по курсам за единицу валюты.
        unit_history = [
            _HistoryPoint(date=row["date"], value=row["unit_rate"])
            for row in rows
        ]
        unit_stats = calculate_statistics(unit_history)
        monthly = build_monthly_history(unit_history, end)
        # 4. Дополняем сводку значениями за номинал и приводим график к тому же масштабу.
        currency_stats = None
        history = []
        if unit_stats is not None and nominal is not None:
            currency_stats = _CurrencyStatistics(
                **unit_stats.model_dump(),
                last_per_nominal=unit_stats.last * nominal,
                min_per_nominal=unit_stats.min * nominal,
                max_per_nominal=unit_stats.max * nominal,
                change_per_nominal=unit_stats.change * nominal,
            )
            history = [
                _HistoryPoint(date=point.date, value=point.value * nominal)
                for point in unit_history
            ]
        # 5. Сохраняем валюту в ответе даже при отсутствии котировок.
        currency = _Currency(
            code=code,
            name=data["name"],
            updated_at=source["updated_at"],
            unit="₽",
            change_unit="₽",
            nominal=nominal,
            statistics=currency_stats,
            history=history,
            monthly=monthly,
        )
        currencies.append(currency)
    # 6. Возвращаем все валюты с исходными границами периода.
    return CurrenciesResponse(start=start, end=end, data=currencies)


def get_metals(start: date, end: date) -> MetalsResponse:
    """Собирает данные для GET /api/metals за выбранный период.
    start — первый день периода включительно.
    end — последний день периода включительно.
    Возвращает статистику и историю цен золота, серебра, платины и палладия.
    """
    # 1. Читаем файл каждого металла и отбираем цены за запрошенный период.
    metals = []
    for code in get_args(MetalCode):
        source = read_json(code)
        data = source["data"]
        rows = filter_history(data["history"], start, end)
        # 2. Сохраняем исходные цены в рублях за грамм и фактические даты котировок.
        history = [
            _HistoryPoint(date=row["date"], value=row["value"])
            for row in rows
        ]
        # 3. Рассчитываем статистику по всем котировкам и формируем месячную таблицу.
        metal = _Metal(
            code=code,
            name=data["name"],
            updated_at=source["updated_at"],
            unit="₽/г",
            change_unit="₽/г",
            statistics=calculate_statistics(history),
            history=history,
            monthly=build_monthly_history(history, end),
        )
        metals.append(metal)
    # 4. Возвращаем все четыре металла с исходными границами периода.
    return MetalsResponse(start=start, end=end, data=metals)
