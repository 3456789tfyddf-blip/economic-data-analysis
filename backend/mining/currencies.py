"""Официальные курсы валют Банка России."""

import asyncio
from datetime import datetime
from decimal import Decimal

import httpx

from ..config import CURRENCIES, DAILY_INFO_URL, DATA_PATHS, HISTORY_START, MOSCOW
from ..services.data import read_json
from .client import get_soap
from .storage import save_data


async def update_currency(client: httpx.AsyncClient, code: str) -> None:
    """Обновляет один валютный ряд с учётом изменения номинала."""
    # 1. Для запроса истории нужен внутренний код ЦБ, а не буквенный код валюты.
    currency_id, name = CURRENCIES[code]
    today = datetime.now(MOSCOW).date()
    root = await get_soap(client, DAILY_INFO_URL, "GetCursDynamicXML", {
        "FromDate": f"{HISTORY_START}T00:00:00",
        "ToDate": f"{today}T00:00:00",
        "ValutaCode": currency_id,
    })
    # 2. Номинал берём из каждой котировки. Курс за единицу считаем до перевода в float.
    rates = {}
    for row in root.findall(".//ValuteCursDynamic"):
        day = datetime.fromisoformat(row.findtext("CursDate", "")).date()
        nominal = int(row.findtext("Vnom", ""))
        value = Decimal(row.findtext("Vcurs", ""))
        if row.findtext("Vcode", "").strip() != currency_id or not HISTORY_START <= day <= today:
            raise ValueError(f"Неверный код или дата котировки {code} за {day}.")
        if day.isoformat() in rates or nominal <= 0 or not value.is_finite() or value <= 0:
            raise ValueError(f"Повторная или некорректная котировка {code} за {day}.")
        rates[day.isoformat()] = {
            "date": day.isoformat(), "nominal": nominal,
            "value": float(value), "unit_rate": float(value / nominal),
        }
    # 3. Пропуск прежних котировок означает, что ответ неполный.
    if DATA_PATHS[code].exists():
        previous = await asyncio.to_thread(read_json, code)
        if any(row["date"] not in rates for row in previous["data"]["history"]):
            raise ValueError(f"ЦБ вернул неполную историю {code}.")
    history = [rates[day] for day in sorted(rates)]
    await asyncio.to_thread(save_data, code, {"code": code, "name": name, "history": history})
