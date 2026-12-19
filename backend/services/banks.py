"""Подготовка квартальных данных банковского сектора."""

from datetime import date
from statistics import mean

from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

from ..config import BANKS_DIR
from ..schemas.banks.cluster import BankClusterResponse, _BankCluster
from ..schemas.banks.ranking import BanksResponse, _BankRank
from ..schemas.banks.series import BankSeriesResponse, _BankQuarter, _BankSeries
from .data import DATA_PATHS, filter_history, read_json


def get_bank_history(
    start: date,
    end: date,
    ids: list[str] | None = None,
) -> list[_BankSeries]:
    """Возвращает квартальную историю банков в миллиардах рублей.
    start — первый день периода включительно.
    end — последний день периода включительно.
    ids — регистрационные номера в порядке выбора. При None берём все банки.
    Вызывает LookupError, если регистрационный номер отсутствует в справочнике.
    """
    # 1. Отбираем из общего справочника только файлы банков.
    bank_ids = [code for code, path in DATA_PATHS.items() if path.parent == BANKS_DIR]
    if ids is None:
        ids = bank_ids
    # 2. Проверяем номера до чтения файлов и сохраняем порядок выбора.
    for number in ids:
        if number not in bank_ids:
            raise LookupError(f"Неизвестный регистрационный номер банка: {number}.")
    # 3. Для каждого банка отбираем кварталы, завершившиеся в заданном периоде.
    banks = []
    for number in ids:
        source = read_json(number)
        data = source["data"]
        rows = filter_history(data["history"], start, end)
        # 4. Переводим активы, капитал и прибыль за отдельный квартал из рублей в млрд ₽.
        history = [
            _BankQuarter(
                date=row["date"],
                assets=row["assets"] / 1_000_000_000,
                capital=row["capital"] / 1_000_000_000,
                profit=row["profit"] / 1_000_000_000,
            )
            for row in rows
        ]
        # 5. Сохраняем банк даже с пустой историей для поиска общего квартала по всей выборке.
        bank = _BankSeries(
            registration_number=number,
            name=data["name"],
            updated_at=source["updated_at"],
            history=history,
        )
        banks.append(bank)
    # 6. Если в период не попал ни один квартал, возвращаем пустой список.
    return banks if any(bank.history for bank in banks) else []


def get_banks(start: date, end: date) -> BanksResponse:
    """Формирует рейтинг банков по активам за последний общий квартал.
    start — первый день периода включительно.
    end — последний день периода включительно.
    Если общего квартала нет, возвращает пустой рейтинг с датой None.
    """
    # 1. Получаем историю всех банков и собираем доступные даты каждого банка.
    banks = get_bank_history(start, end)
    dates = [{quarter.date for quarter in bank.history} for bank in banks]
    # 2. Выбираем последнюю дату, за которую отчитались все банки.
    common_dates = set.intersection(*dates) if dates else set()
    if not common_dates:
        return BanksResponse(start=start, end=end, unit="млрд ₽", date=None, data=[])
    report_date = max(common_dates)
    # 3. Сопоставляем каждому банку его показатели за выбранный квартал.
    reports = []
    for bank in banks:
        quarter = next(row for row in bank.history if row.date == report_date)
        reports.append((bank, quarter))
    # 4. Сортируем банки по убыванию активов и присваиваем места с единицы.
    reports.sort(key=lambda item: item[1].assets, reverse=True)
    ranking = [
        _BankRank(
            rank=rank,
            registration_number=bank.registration_number,
            name=bank.name,
            updated_at=bank.updated_at,
            assets=quarter.assets,
            capital=quarter.capital,
            profit=quarter.profit,
        )
        for rank, (bank, quarter) in enumerate(reports, start=1)
    ]
    # 5. Возвращаем рейтинг и общую дату окончания квартала.
    return BanksResponse(start=start, end=end, unit="млрд ₽", date=report_date, data=ranking)


def get_bank_series(
    start: date,
    end: date,
    ids: list[str],
) -> BankSeriesResponse:
    """Собирает квартальные ряды для GET /api/banks/series.
    start — первый день периода включительно.
    end — последний день периода включительно.
    ids — регистрационные номера банков в порядке выбора.
    Возвращает пустой список банков, если у них меньше двух общих кварталов.
    """
    # 1. Получаем историю только выбранных банков в миллиардах рублей.
    banks = get_bank_history(start, end, ids)
    # 2. Проверяем, что сравнить динамику можно хотя бы за два общих квартала.
    dates = [{quarter.date for quarter in bank.history} for bank in banks]
    if not dates or len(set.intersection(*dates)) < 2:
        banks = []
    # 3. Возвращаем все доступные кварталы каждого банка за запрошенный период.
    return BankSeriesResponse(start=start, end=end, unit="млрд ₽", data=banks)


def get_bank_clusters(
    start: date,
    end: date,
    k: int,
) -> BankClusterResponse:
    """Группирует банки по активам и прибыли за последний общий квартал.
    start — первый день периода включительно.
    end — последний день периода включительно.
    k — число групп от двух до пяти.
    Возвращает группы по убыванию средних активов или пустой список без общего квартала.
    """
    # 1. Берём показатели всех банков за ту же дату, что и в рейтинге.
    ranking = get_banks(start, end)
    if not ranking.data:
        return BankClusterResponse(start=start, end=end, k=k, unit=ranking.unit, date=None, data=[])
    # 2. Стандартизуем активы и прибыль отдельно, чтобы уравнять масштабы признаков.
    features = [[bank.assets, bank.profit] for bank in ranking.data]
    scaled = StandardScaler().fit_transform(features)
    # 3. Фиксируем начальное состояние для воспроизводимости результатов K-means.
    model = KMeans(n_clusters=k, init="k-means++", n_init=10, random_state=42)
    labels = model.fit_predict(scaled)
    # 4. Собираем участников каждой группы в порядке банковского рейтинга.
    groups: dict[int, list[_BankRank]] = {}
    for bank, label in zip(ranking.data, labels):
        groups.setdefault(int(label), []).append(bank)
    # 5. Рассчитываем средние в млрд ₽ и сортируем группы по убыванию средних активов.
    summaries = [
        (mean(bank.assets for bank in members), mean(bank.profit for bank in members), members)
        for members in groups.values()
    ]
    summaries.sort(key=lambda item: item[0], reverse=True)
    # 6. Присваиваем номера после сортировки и сохраняем регистрационные номера банков.
    clusters = [
        _BankCluster(
            group=number,
            count=len(members),
            mean_assets=mean_assets,
            mean_profit=mean_profit,
            banks=[bank.registration_number for bank in members],
        )
        for number, (mean_assets, mean_profit, members) in enumerate(summaries, start=1)
    ]
    # 7. Возвращаем группы и дату окончания общего квартала.
    return BankClusterResponse(
        start=start,
        end=end,
        k=k,
        unit=ranking.unit,
        date=ranking.date,
        data=clusters,
    )
