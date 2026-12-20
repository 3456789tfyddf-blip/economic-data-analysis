"""Квартальные показатели банков по формам 806, 123 и 102."""

import asyncio
from datetime import date
from decimal import Decimal

import httpx

from ..config import BANK_NAMES, BANK_QUARTERS, BANK_START, CREDIT_ORG_INFO_URL
from .client import get_soap
from .storage import save_data


async def update_bank(client: httpx.AsyncClient, number: str) -> None:
    """Записывает банк только после получения всех кварталов общей выборки."""
    history = []
    previous = 0
    # 1. Первая дата нужна для вычитания прибыли, накопленной до начала выборки.
    for index in range(BANK_QUARTERS + 1):
        month = BANK_START.month - 1 + index * 3
        report = date(BANK_START.year + month // 12, month % 12 + 1, 1)
        timestamp = f"{report}T00:00:00"
        # 2. В форме 102 прибыль и убыток указаны с начала года в тысячах рублей.
        root = await get_soap(client, CREDIT_ORG_INFO_URL, "Data102FXML", {
            "CredorgNumber": number, "dt": timestamp,
        })
        form = root.find(".//F102FNew")
        if form is None or form.get("regnum") != number or form.get("dt") != str(report):
            raise ValueError(f"Нет формы 102 банка {number} на {report}.")
        amounts = {}
        for row in form.findall("F102"):
            symbol = row.findtext("symbol")
            if symbol in ("61101", "61102", "81201", "81202", "81101", "81102") and row.findtext("tp3"):
                amounts[symbol] = int(row.findtext("tp3"))
        # Если одна строка пуста, сверяем результат с совокупным доходом.
        total = amounts.get("61101", 0) - amounts.get("61102", 0)
        if "61101" not in amounts or "61102" not in amounts:
            # В каждой паре ЦБ может заполнить только одну сторону (доход или расход).
            for positive, negative in (("61101", "61102"), ("81201", "81202"), ("81101", "81102")):
                if positive not in amounts and negative not in amounts:
                    raise ValueError(f"Нет строк {positive} и {negative} банка {number} на {report}.")
            confirmed = (amounts.get("81201", 0) - amounts.get("81202", 0)
                         - amounts.get("81101", 0) + amounts.get("81102", 0))
            if total != confirmed:
                raise ValueError(f"Не подтверждена прибыль банка {number} на {report}.")
        # 3. Отчёт на 1 января относится к IV кварталу предыдущего года.
        # Для I квартала берём результат без вычитания прошлогодней прибыли.
        profit = total if report.month == 4 else total - previous
        previous = total
        if index == 0:
            continue
        # 4. Активы за отчётный период находятся в KOL3 строки 14 баланса.
        root = await get_soap(client, CREDIT_ORG_INFO_URL, "GetF806Xml", {
            "CredorgNumber": number, "dateTime": timestamp,
        })
        balance = root.find(".//Docs")
        if balance is None or balance.get("OnDate", "").split(" ")[0] != report.strftime("%d.%m.%Y"):
            raise ValueError(f"Нет баланса банка {number} на {report}.")
        row = balance.find("./f806/row[@NUM_STR='14']")
        if row is None or row.get("LABEL", "").strip() != "Всего активов":
            raise ValueError(f"Нет итога активов банка {number} на {report}.")
        assets = Decimal(row.attrib["KOL3"]) * 1000
        # 5. В форме 123 строка 000 содержит итог собственных средств.
        root = await get_soap(client, CREDIT_ORG_INFO_URL, "Data123FormFullXML", {
            "CredorgNumber": number, "OnDate": timestamp,
        })
        capital_form = root.find(".//F123DATA")
        if capital_form is None or capital_form.get("OnDate") != report.strftime("%Y%m%d"):
            raise ValueError(f"Нет формы 123 банка {number} на {report}.")
        capital = Decimal(capital_form.findtext("./F123[CODE='000']/VALUE", "")) * 1000
        if assets <= 0 or assets != int(assets) or capital != int(capital):
            raise ValueError(f"Некорректные суммы банка {number} на {report}.")
        history.append({
            "year": report.year - 1 if report.month == 1 else report.year,
            "quarter": 4 if report.month == 1 else (report.month - 1) // 3,
            "assets": int(assets),
            "capital": int(capital),
            "profit": profit * 1000,
        })
    data = {"name": BANK_NAMES[number], "registration_number": number, "history": history}
    await asyncio.to_thread(save_data, number, data)
