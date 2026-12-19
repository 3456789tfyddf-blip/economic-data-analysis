"""Подготовка показателей и расчёты для страницы «Исследования»."""

from calendar import monthrange
from datetime import date
from decimal import Decimal
from itertools import combinations, pairwise
from math import ceil, isclose, sqrt
from statistics import correlation
from typing import get_args

import numpy as np
from sklearn.preprocessing import StandardScaler

from ..schemas.common import CurrencyCode, MacroCode, MetalCode
from ..schemas.overview.common import _HistoryPoint
from ..schemas.research.anomalies import AnomaliesResponse, _AnomalyPoint, _AnomalyStatistics
from ..schemas.research.common import _Code, _Method, _MonthlyValue, _Transform
from ..schemas.research.comparison import (
    ComparisonResponse,
    _ComparisonPoint,
    _ComparisonSeries,
    _ComparisonStatistics,
)
from ..schemas.research.correlation import CorrelationResponse, _CorrelationPair, _CorrelationPoint
from ..schemas.research.distribution import DistributionResponse, _DistributionStatistics, _HistogramBin
from ..schemas.research.indicators import IndicatorsResponse, _Indicator
from ..schemas.research.lags import LagsResponse, _LagPoint, _LagResult
from .data import filter_history, read_json
from .overview import build_monthly_history


INDICATOR_GROUPS = {
    "macro": get_args(MacroCode),
    "currencies": get_args(CurrencyCode),
    "metals": get_args(MetalCode),
}

INDICATOR_UNITS = {
    "macro": "трлн ₽",
    "currencies": "₽",
    "metals": "₽/г",
}

_MonthlySeries = tuple[str, str, dict[str, float]]


def get_indicators() -> IndicatorsResponse:
    """Собирает справочник показателей для GET /api/indicators.
    Возвращает код, название, группу, единицу измерения и доступный период каждого ряда.
    Вызывает OSError, если в файле показателя нет наблюдений.
    """
    # 1. Перебираем показатели в порядке разделов справочника.
    indicators = []
    for group, codes in INDICATOR_GROUPS.items():
        for code in codes:
            # 2. Читаем исходную историю и проверяем наличие наблюдений.
            data = read_json(code)["data"]
            history = data.get("history")
            if not history:
                raise OSError(f"В файле показателя {code} нет наблюдений.")
            # 3. Для ключевой ставки используем проценты, для остальных — единицу группы.
            unit = "%" if code == "rate" else INDICATOR_UNITS[group]
            # 4. Берём границы периода из первой и последней записей исходного ряда.
            indicator = _Indicator(
                code=code,
                name=data["name"],
                group=group,
                unit=unit,
                available_from=history[0]["date"],
                available_to=history[-1]["date"],
            )
            indicators.append(indicator)
    # 5. Возвращаем справочник без самих наблюдений.
    return IndicatorsResponse(data=indicators)


def get_monthly_series(
    code: _Code,
    start: date,
    end: date,
) -> _MonthlySeries:
    """Готовит месячный ряд одного показателя для исследований.
    code — код макроэкономического показателя, валюты или металла.
    start — первый день периода включительно.
    end — последний день периода включительно.
    Возвращает название, единицу измерения и словарь значений по месяцам YYYY-MM.
    """
    # 1. Читаем историю показателя и отбираем наблюдения за запрошенный период.
    data = read_json(code)["data"]
    rows = filter_history(data["history"], start, end)
    # 2. Для валют берём курс за единицу, а денежные объёмы переводим в трлн ₽.
    group = next(group for group, codes in INDICATOR_GROUPS.items() if code in codes)
    unit = "%" if code == "rate" else INDICATOR_UNITS[group]
    field = "unit_rate" if group == "currencies" else "value"
    divisor = 1_000_000_000_000 if group == "macro" and code != "rate" else 1
    history = [
        _HistoryPoint(date=row["date"], value=row[field] / divisor)
        for row in rows
    ]
    # 3. Оставляем последнее доступное наблюдение каждого завершённого месяца.
    monthly = build_monthly_history(history, end)
    # 4. Сохраняем подписи вместе с рядом, чтобы не читать файл повторно.
    values = {point.month: point.value for point in monthly}
    return data["name"], unit, values


def get_common_series(
    codes: list[_Code],
    start: date,
    end: date,
) -> tuple[dict[_Code, _MonthlySeries], int]:
    """Сопоставляет месячные ряды для сравнения динамики и расчёта корреляций.
    codes — коды показателей в порядке выбора.
    start — первый день периода включительно.
    end — последний день периода включительно.
    Возвращает для каждого кода название, единицу и значения за общие месяцы.
    Второй элемент результата — число месяцев, исключённых из-за пропусков.
    Вызывает ValueError, если общих месяцев меньше пяти.
    """
    # 1. Получаем месячные значения каждого выбранного показателя.
    series = {code: get_monthly_series(code, start, end) for code in codes}
    # 2. Находим месяцы, за которые есть наблюдения во всех рядах.
    months = [set(values) for _, _, values in series.values()]
    common_months = sorted(set.intersection(*months)) if months else []
    if len(common_months) < 5:
        raise ValueError("Для исследования нужно не менее пяти общих месяцев.")
    # 3. Считаем все окончания месяцев в периоде, включая месяцы без данных во всех рядах.
    total_months = (end.year - start.year) * 12 + end.month - start.month
    if end.day == monthrange(end.year, end.month)[1]:
        total_months += 1
    excluded = total_months - len(common_months)
    # 4. Сохраняем порядок показателей и располагаем общие месяцы от ранних к поздним.
    aligned = {
        code: (name, unit, {month: values[month] for month in common_months})
        for code, (name, unit, values) in series.items()
    }
    return aligned, excluded


def get_comparison(
    codes: list[_Code],
    start: date,
    end: date,
) -> ComparisonResponse:
    """Сравнивает динамику показателей относительно первого общего месяца.
    codes — коды показателей в порядке выбора.
    start — первый день периода включительно.
    end — последний день периода включительно.
    Возвращает индексы, процентные изменения и фактические месячные значения.
    Вызывает ValueError при недостатке общих месяцев или нулевой базе сравнения.
    """
    # 1. Сопоставляем ряды по общим месяцам и учитываем пропуски.
    series, excluded = get_common_series(codes, start, end)
    data = []
    for code, (name, unit, values) in series.items():
        # 2. Принимаем первое общее значение за базу индекса 100.
        first = next(iter(values.values()))
        if first == 0:
            raise ValueError(f"Нельзя рассчитать индекс для «{name}» при нулевом первом значении.")
        # 3. Рассчитываем обе шкалы графика и сохраняем фактические значения для подсказок.
        history = []
        for month, value in values.items():
            index = value / first * 100
            point = _ComparisonPoint(
                month=month,
                value=value,
                index=index,
                change_percent=index - 100,
            )
            history.append(point)
        # 4. Берём итоговый индекс и изменение из последней точки графика.
        last = history[-1]
        statistics = _ComparisonStatistics(
            first=first,
            last=last.value,
            index=last.index,
            change_percent=last.change_percent,
        )
        # 5. Объединяем подписи, итоговую статистику и историю показателя.
        indicator = _ComparisonSeries(
            code=code,
            name=name,
            unit=unit,
            statistics=statistics,
            history=history,
        )
        data.append(indicator)
    # 6. У всех рядов одинаковое число наблюдений после сопоставления.
    return ComparisonResponse(
        start=start,
        end=end,
        observations=len(data[0].history),
        excluded=excluded,
        data=data,
    )


def get_correlation(
    codes: list[_Code],
    start: date,
    end: date,
    method: _Method,
    transform: _Transform,
) -> CorrelationResponse:
    """Рассчитывает корреляции для всех пар выбранных показателей.
    codes — коды показателей в порядке строк и столбцов матрицы.
    start — первый день периода включительно.
    end — последний день периода включительно.
    method — коэффициент Пирсона или Спирмена.
    transform — уровни или разности соседних наблюдений общей выборки.
    Возвращает матрицу, пары по силе связи и точки диаграммы рассеяния.
    """
    # 1. Получаем значения всех показателей за одни и те же месяцы.
    series, excluded = get_common_series(codes, start, end)
    _, _, first_series = series[codes[0]]
    months = list(first_series)
    rows = [list(values.values()) for _, _, values in series.values()]
    # 2. Относим разность ко второму месяцу. Decimal сохраняет равенство одинаковых изменений.
    if transform == "changes":
        months = months[1:]
        rows = [
            [float(Decimal(str(current)) - Decimal(str(previous))) for previous, current in pairwise(row)]
            for row in rows
        ]
    # 3. На диагонали ставим единицы, для постоянных рядов оставляем всю строку и столбец пустыми.
    size = len(codes)
    matrix: list[list[float | None]] = [[None] * size for _ in codes]
    for i, row in enumerate(rows):
        if min(row) != max(row):
            matrix[i][i] = 1.0
    # 4. Считаем каждую пару один раз и записываем результат в обе половины матрицы.
    calculation = "linear" if method == "pearson" else "ranked"
    pairs = []
    for i, j in combinations(range(size), 2):
        coefficient = None
        if matrix[i][i] is not None and matrix[j][j] is not None:
            coefficient = correlation(rows[i], rows[j], method=calculation)
            matrix[i][j] = matrix[j][i] = coefficient
        # 5. Определяем направление связи по знаку и модулю коэффициента.
        if coefficient is None:
            direction = "undefined"
        elif abs(coefficient) < 0.1:
            direction = "near_zero"
        else:
            direction = "positive" if coefficient > 0 else "negative"
        pair = _CorrelationPair(
            x=codes[i],
            y=codes[j],
            coefficient=coefficient,
            direction=direction,
        )
        pairs.append(pair)
    # 6. Сортируем пары по убыванию силы связи, неопределённые оставляем в конце.
    pairs.sort(key=lambda pair: -abs(pair.coefficient) if pair.coefficient is not None else 1)
    # 7. Для диаграммы сохраняем уровни или разности даже при расчёте по рангам.
    history = [
        _CorrelationPoint(month=month, **{code: row[i] for code, row in zip(codes, rows)})
        for i, month in enumerate(months)
    ]
    # 8. Возвращаем число наблюдений после преобразования и пропуски исходной выборки.
    return CorrelationResponse(
        start=start,
        end=end,
        codes=codes,
        method=method,
        transform=transform,
        observations=len(months),
        excluded=excluded,
        matrix=matrix,
        pairs=pairs,
        history=history,
    )


def get_distribution(
    code: _Code,
    start: date,
    end: date,
) -> DistributionResponse:
    """Рассчитывает распределение фактических месячных значений одного показателя.
    code — код выбранного показателя.
    start — первый день периода включительно.
    end — последний день периода включительно.
    Возвращает описательную статистику, интервалы гистограммы и историю наблюдений.
    Вызывает ValueError, если за период нет месячных значений.
    """
    # 1. Получаем ряд выбранного показателя независимо от пропусков в других рядах.
    name, unit, series = get_monthly_series(code, start, end)
    if not series:
        raise ValueError(f"За выбранный период нет месячных значений показателя «{name}».")
    # 2. Считаем пропуски только среди месяцев, конец которых входит в период.
    observations = len(series)
    total_months = (end.year - start.year) * 12 + end.month - start.month
    if end.day == monthrange(end.year, end.month)[1]:
        total_months += 1
    # 3. Рассчитываем квартили с линейной интерполяцией и статистику для карточек.
    values = np.array(list(series.values()))
    q1, median, q3 = np.percentile(values, [25, 50, 75], method="linear")
    minimum, maximum = np.min(values), np.max(values)
    statistics = _DistributionStatistics(
        min=minimum,
        q1=q1,
        median=median,
        q3=q3,
        max=maximum,
        mean=minimum if minimum == maximum else np.mean(values),
        std_dev=0.0 if minimum == maximum else np.std(values),
    )
    # 4. Для постоянного ряда оставляем один интервал с совпадающими границами.
    if minimum == maximum:
        histogram = [_HistogramBin(lower=minimum, upper=maximum, count=observations)]
    else:
        bins = min(25, ceil(sqrt(observations)))
        counts, edges = np.histogram(values, bins=bins)
        histogram = [
            _HistogramBin(lower=edges[i], upper=edges[i + 1], count=count)
            for i, count in enumerate(counts)
        ]
    # 5. Формируем строки таблицы в хронологическом порядке.
    history = [_MonthlyValue(month=month, value=value) for month, value in series.items()]
    # 6. Возвращаем результаты расчёта и число исключённых месяцев.
    return DistributionResponse(
        code=code,
        start=start,
        end=end,
        name=name,
        unit=unit,
        observations=observations,
        excluded=total_months - observations,
        statistics=statistics,
        histogram=histogram,
        history=history,
    )


def get_lags(
    x: _Code,
    y: _Code,
    start: date,
    end: date,
    method: _Method,
    transform: _Transform,
    max_lag: int,
) -> LagsResponse:
    """Сравнивает два ряда при разных сдвигах по календарным месяцам.
    x — код первого ряда, по которому отсчитываем время.
    y — код второго ряда, который сдвигаем относительно первого.
    start — первый день периода включительно.
    end — последний день периода включительно.
    method — коэффициент Пирсона или Спирмена.
    transform — фактические уровни или изменения за месяц.
    max_lag — максимальный сдвиг в каждую сторону в месяцах.
    Возвращает результаты для сдвигов с тремя и более парами и лучший лаг.
    """
    # 1. Загружаем ряды независимо и сохраняем фактические значения для подсказок.
    _, _, x_values = get_monthly_series(x, start, end)
    _, _, y_values = get_monthly_series(y, start, end)
    # 2. Для изменений требуем наличие предыдущего календарного месяца в том же ряду.
    rows = []
    for values in (x_values, y_values):
        levels = {np.datetime64(month, "M"): value for month, value in values.items()}
        if transform == "changes":
            changes = {}
            for month, value in levels.items():
                previous = month - np.timedelta64(1, "M")
                if previous in levels:
                    changes[month] = float(Decimal(str(value)) - Decimal(str(levels[previous])))
            rows.append(changes)
        else:
            rows.append(levels)
    x_row, y_row = rows
    # 3. При положительном лаге берём второй показатель за более поздний месяц.
    calculation = "linear" if method == "pearson" else "ranked"
    lags = []
    for lag in range(-max_lag, max_lag + 1):
        shift = np.timedelta64(lag, "M")
        pairs = [(month, month + shift) for month in x_row if month + shift in y_row]
        if len(pairs) < 3:
            continue
        # 4. Корреляция определена, только если оба ряда меняются на выбранных парах.
        left = [x_row[a] for a, _ in pairs]
        right = [y_row[b] for _, b in pairs]
        constant_x = min(left) == max(left)
        constant_y = min(right) == max(right)
        coefficient = None
        if not constant_x and not constant_y:
            coefficient = correlation(left, right, method=calculation)
        # 5. Стандартизуем оба столбца заново для каждого сдвига.
        scaled = StandardScaler().fit_transform(np.column_stack((left, right)))
        # 6. Постоянный ряд показываем на нулевой линии. В подсказках оставляем уровни.
        history = [
            _LagPoint(
                x_month=str(a),
                y_month=str(b),
                x_value=x_values[str(a)],
                y_value=y_values[str(b)],
                x=0.0 if constant_x else scaled[i, 0],
                y=0.0 if constant_y else scaled[i, 1],
            )
            for i, (a, b) in enumerate(pairs)
        ]
        lags.append(_LagResult(lag=lag, coefficient=coefficient, observations=len(pairs), history=history))
    # 7. При равной силе связи выбираем сдвиг, ближайший к нулю.
    best = max(
        (result for result in lags if result.coefficient is not None),
        key=lambda result: (abs(result.coefficient), -abs(result.lag)),
        default=None,
    )
    # 8. Возвращаем сдвиги по возрастанию, включая те, где коэффициент не определён.
    return LagsResponse(
        x=x,
        y=y,
        start=start,
        end=end,
        method=method,
        transform=transform,
        max_lag=max_lag,
        best_lag=best.lag if best is not None else None,
        lags=lags,
    )


def get_anomalies(
    code: _Code,
    start: date,
    end: date,
    transform: _Transform = "changes",
    threshold: float = 3.0,
) -> AnomaliesResponse:
    """Ищет необычные уровни или изменения показателя по Z-оценке.
    code — код исследуемого показателя.
    start — первый день периода включительно.
    end — последний день периода включительно.
    transform — проверка уровней или месячных изменений.
    threshold — минимальный модуль Z-оценки для признания наблюдения аномальным.
    Возвращает статистику и результаты проверки по месяцам.
    Вызывает ValueError, если для выбранного режима нет наблюдений.
    """
    # 1. Получаем фактические уровни и определяем единицу месячного изменения.
    name, unit, series = get_monthly_series(code, start, end)
    change_unit = "п. п." if code == "rate" else unit
    # 2. Считаем изменения для таблицы в обоих режимах, не переходя через пропуски.
    changes = {}
    for month, value in series.items():
        previous = str(np.datetime64(month, "M") - np.timedelta64(1, "M"))
        if previous in series:
            changes[month] = float(Decimal(str(value)) - Decimal(str(series[previous])))
    # 3. Выбираем ряд для проверки и исключаем месяцы без нужных данных.
    selected = series if transform == "levels" else changes
    if not selected:
        raise ValueError(f"За выбранный период нет наблюдений для анализа аномалий «{name}».")
    observations = len(selected)
    total_months = (end.year - start.year) * 12 + end.month - start.month
    if end.day == monthrange(end.year, end.month)[1]:
        total_months += 1
    # 4. Первый месяц служит базой для разностей и не считается пропуском.
    expected = total_months - 1 if transform == "changes" else total_months
    # 5. Для постоянного ряда фиксируем нулевой разброс без погрешности вычислений.
    values = np.array(list(selected.values()))
    constant = np.min(values) == np.max(values)
    mean = float(values[0]) if constant else float(np.mean(values))
    std_dev = 0.0 if constant else float(np.std(values))
    # 6. Определяем направление отклонения и проверяем порог до округления Z-оценки.
    history = []
    for month, value in selected.items():
        if value == mean:
            direction = "equal"
        else:
            direction = "above" if value > mean else "below"
        z_score = None
        is_anomaly = None
        if std_dev > 0:
            z_score = (value - mean) / std_dev
            # Учитываем погрешность float при точном попадании на границу.
            is_anomaly = abs(z_score) >= threshold or isclose(abs(z_score), threshold, rel_tol=1e-14)
        point = _AnomalyPoint(
            month=month,
            value=series[month],
            change=changes.get(month),
            z_score=z_score,
            is_anomaly=is_anomaly,
            direction=direction,
        )
        history.append(point)
    # 7. При нулевом разбросе оставляем показатели, зависящие от Z-оценки, неопределёнными.
    count = sum(point.is_anomaly is True for point in history) if std_dev > 0 else None
    statistics = _AnomalyStatistics(
        mean=mean,
        std_dev=std_dev,
        anomaly_count=count,
        anomaly_percent=count / observations * 100 if count is not None else None,
        max_abs_z=max((abs(point.z_score) for point in history if point.z_score is not None), default=None),
    )
    # 8. Возвращаем статистику и историю для обоих графиков и таблицы.
    return AnomaliesResponse(
        code=code,
        name=name,
        unit=unit,
        change_unit=change_unit,
        start=start,
        end=end,
        transform=transform,
        threshold=threshold,
        observations=observations,
        excluded=expected - observations,
        statistics=statistics,
        history=history,
    )
