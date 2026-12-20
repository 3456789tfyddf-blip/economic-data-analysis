"""Загрузка макроэкономических показателей Банка России."""

import asyncio
import math
from datetime import datetime, timedelta
from decimal import Decimal

import httpx

from ..config import DAILY_INFO_URL, DATA_PATHS, HISTORY_START, MOSCOW
from ..services.data import read_json
from .client import get_json, get_soap
from .storage import save_data


async def update_key_rate(client: httpx.AsyncClient) -> None:
    """Обновляет историю ключевой ставки в процентах годовых."""
    # 1. В KeyRateXML регистр параметров fromDate и ToDate различается.
    today = datetime.now(MOSCOW).date()
    root = await get_soap(client, DAILY_INFO_URL, "KeyRateXML", {
        "fromDate": f"{HISTORY_START}T00:00:00",
        "ToDate": f"{today}T00:00:00",
    })
    # 2. Каждая запись KR содержит дату действия ставки и её значение.
    history = []
    for row in root.findall(".//KeyRate/KR"):
        day = datetime.fromisoformat(row.findtext("DT", "")).date()
        rate = float(row.findtext("Rate", ""))
        if not HISTORY_START <= day <= today or not math.isfinite(rate) or rate < 0:
            raise ValueError(f"Некорректная ключевая ставка за {day}.")
        history.append({"date": day.isoformat(), "value": rate})
    # 3. Проверяем, что на дату приходится одна ставка и прежние даты не пропали.
    dates = {row["date"] for row in history}
    if len(dates) != len(history):
        raise ValueError("В истории ключевой ставки повторяются даты.")
    if DATA_PATHS["rate"].exists():
        previous = await asyncio.to_thread(read_json, "rate")
        if any(row["date"] not in dates for row in previous["data"]["history"]):
            raise ValueError("ЦБ вернул неполную историю ключевой ставки.")
    # 4. ЦБ возвращает свежие ставки первыми. В файле начинаем с самой ранней.
    history.sort(key=lambda row: row["date"])
    data = {"code": "rate", "name": "Ключевая ставка", "history": history}
    await asyncio.to_thread(save_data, "rate", data)


async def update_money_supply(client: httpx.AsyncClient) -> None:
    """Обновляет месячные значения денежной массы М2 в рублях."""
    # 1. В категории 5 запрашиваем итоговую строку 12 показателя 7.
    today = datetime.now(MOSCOW).date()
    result = await get_json(client, "dataNew", {
        "categoryId": 5, "i_ids": 7, "m2_ids": 12,
        "y1": HISTORY_START.year, "y2": today.year,
    })
    history = []
    for row in result["RowData"]:
        # 2. Проверяем, что получили месячный итог М2 в миллиардах рублей.
        if (row["indicator_id"] != 7 or row["measure2_id"] != 12
                or row["unit_id"] != 3 or row["periodicity"] != "month"):
            raise ValueError("Вместо месячного итога М2 получен другой показатель.")
        # 3. Отчёт за январь датирован 1 февраля. В анализе используем 31 января.
        report = datetime.fromisoformat(row["date"]).date()
        day = report - timedelta(days=1)
        if report.day != 1 or not HISTORY_START <= day <= today:
            raise ValueError(f"Некорректная отчётная дата М2: {report}.")
        # 4. Переводим миллиарды в целые рубли без погрешности умножения float.
        rubles = Decimal(str(row["obs_val"])) * 1_000_000_000
        if not rubles.is_finite() or rubles <= 0 or rubles != int(rubles):
            raise ValueError(f"Некорректная величина М2 за {day}.")
        history.append({
            "date": day.isoformat(),
            "report_date": report.isoformat(),
            "value": int(rubles),
        })
    # 5. Проверяем, что на месяц приходится один итог и прежние месяцы не пропали.
    dates = {row["date"] for row in history}
    if len(dates) != len(history):
        raise ValueError("В истории М2 повторяются месяцы.")
    if DATA_PATHS["m2"].exists():
        previous = await asyncio.to_thread(read_json, "m2")
        if any(row["date"] not in dates for row in previous["data"]["history"]):
            raise ValueError("ЦБ вернул неполную историю М2.")
    # 6. В RowData записи могут идти в произвольном порядке.
    history.sort(key=lambda row: row["date"])
    data = {"code": "m2", "name": "Денежная масса М2", "history": history}
    await asyncio.to_thread(save_data, "m2", data)


async def update_loans(client: httpx.AsyncClient) -> None:
    """Суммирует задолженность физлиц и организаций с ИП по всей России."""
    today = datetime.now(MOSCOW).date()
    months = {}
    # 1. Категории 20 и 22 публикуются отдельно. Связываем их по отчётной дате.
    for category, indicator, field in (
        (20, 42, "individuals"),
        (22, 50, "organizations_and_entrepreneurs"),
    ):
        result = await get_json(client, "dataNew", {
            "categoryId": category, "i_ids": indicator, "m1_ids": 22, "m2_ids": 35,
            "y1": HISTORY_START.year, "y2": today.year,
        })
        for row in result["RowData"]:
            if (row["indicator_id"] != indicator or row["measure1_id"] != 22
                    or row["measure2_id"] != 35 or row["unit_id"] != 6
                    or row["periodicity"] != "month"):
                raise ValueError("Неверный показатель задолженности или единица измерения.")
            report = datetime.fromisoformat(row["date"]).date()
            day = report - timedelta(days=1)
            if report.day != 1 or not HISTORY_START <= day <= today:
                raise ValueError(f"Неверная отчётная дата кредитов: {report}.")
            # 2. Обе категории выражены в миллионах рублей.
            parts = months.setdefault(report, {})
            value = Decimal(str(row["obs_val"])) * 1_000_000
            if field in parts or not value.is_finite() or value < 0 or value != int(value):
                raise ValueError(f"Некорректная задолженность за {report}.")
            parts[field] = int(value)
    # 3. Используем только месяцы, за которые опубликованы обе составляющие.
    history = []
    for report, parts in sorted(months.items()):
        if len(parts) == 2:
            history.append({
                "date": (report - timedelta(days=1)).isoformat(),
                "report_date": report.isoformat(),
                "value": sum(parts.values()),
                **parts,
            })
    if DATA_PATHS["loan"].exists():
        previous = await asyncio.to_thread(read_json, "loan")
        dates = {row["date"] for row in history}
        if any(row["date"] not in dates for row in previous["data"]["history"]):
            raise ValueError("ЦБ вернул неполную историю кредитов.")
    data = {"code": "loan", "name": "Кредиты", "history": history}
    await asyncio.to_thread(save_data, "loan", data)


async def update_deposits(client: httpx.AsyncClient) -> None:
    """Суммирует девять составляющих депозитов без двойного учёта агрегатов."""
    # 1. Для каждого агрегата выбираем три сектора в одном и том же порядке.
    groups = {
        6: ("transferable_rub", [14, 15, 16]),
        7: ("other_rub", [20, 21, 22]),
        8: ("foreign_currency", [24, 25, 26]),
    }
    sectors = ("other_financial", "nonfinancial", "households")
    today = datetime.now(MOSCOW).date()
    result = await get_json(client, "dataNew", {
        "categoryId": 5, "i_ids": list(groups),
        "m2_ids": [number for _, ids in groups.values() for number in ids],
        "y1": HISTORY_START.year, "y2": today.year,
    })
    # 2. ЦБ возвращает строки вперемешку. Группируем по дате и номеру составляющей.
    months = {}
    for row in result["RowData"]:
        number = row["measure2_id"]
        indicator = row["indicator_id"]
        if (indicator not in groups or number not in groups[indicator][1]
                or row["unit_id"] != 3 or row["periodicity"] != "month"):
            raise ValueError("Неверная составляющая депозитов или единица измерения.")
        report = datetime.fromisoformat(row["date"]).date()
        if report.day != 1 or not HISTORY_START <= report - timedelta(days=1) <= today:
            raise ValueError(f"Неверная отчётная дата депозитов: {report}.")
        parts = months.setdefault(report, {})
        value = Decimal(str(row["obs_val"])) * 1_000_000_000
        if number in parts or not value.is_finite() or value < 0 or value != int(value):
            raise ValueError(f"Некорректная сумма депозитов за {report}.")
        parts[number] = int(value)
    # 3. Для каждого месяца сохраняем итог и расшифровку по видам и секторам.
    history = []
    for report, parts in sorted(months.items()):
        if len(parts) != 9:
            raise ValueError(f"Не хватает составляющих депозитов за {report}.")
        point = {
            "date": (report - timedelta(days=1)).isoformat(),
            "report_date": report.isoformat(),
            "value": sum(parts.values()),
        }
        for field, ids in groups.values():
            point[field] = {sector: parts[number] for sector, number in zip(sectors, ids)}
        history.append(point)
    if DATA_PATHS["dep"].exists():
        previous = await asyncio.to_thread(read_json, "dep")
        dates = {row["date"] for row in history}
        if any(row["date"] not in dates for row in previous["data"]["history"]):
            raise ValueError("ЦБ вернул неполную историю депозитов.")
    data = {"code": "dep", "name": "Депозиты", "history": history}
    await asyncio.to_thread(save_data, "dep", data)
