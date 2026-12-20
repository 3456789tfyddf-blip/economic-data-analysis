"""Учётные цены драгоценных металлов за грамм."""

import asyncio
import logging
import math
from datetime import datetime

import httpx

from ..config import DAILY_INFO_URL, DATA_PATHS, HISTORY_START, METALS, MOSCOW
from ..services.data import read_json
from .client import get_soap
from .storage import save_data


logger = logging.getLogger("uvicorn.error")


async def update_metals(client: httpx.AsyncClient) -> None:
    """Получает все четыре металла одним запросом и обновляет файлы по отдельности."""
    today = datetime.now(MOSCOW).date()
    root = await get_soap(client, DAILY_INFO_URL, "DragMetDynamicXML", {
        "fromDate": f"{HISTORY_START}T00:00:00",
        "ToDate": f"{today}T00:00:00",
    })
    # 1. Разделяем общий ответ по числовому коду металла.
    rows = {number: [] for number in METALS}
    for row in root.findall(".//DrgMet"):
        number = row.findtext("CodMet")
        if number in rows:
            rows[number].append(row)
    # 2. Ошибка одной цены не мешает записать другие металлы.
    for number, (code, name) in METALS.items():
        try:
            prices = {}
            for row in rows[number]:
                day = datetime.fromisoformat(row.findtext("DateMet", "")).date()
                price = float(row.findtext("price", ""))
                if not HISTORY_START <= day <= today or day.isoformat() in prices:
                    raise ValueError(f"Повторная или неверная дата цены {code} за {day}.")
                if not math.isfinite(price) or price <= 0:
                    raise ValueError(f"Неверная цена {code} за {day}.")
                prices[day.isoformat()] = price
            # 3. Отбрасываем неполный ряд и сохраняем цены по возрастанию даты.
            if DATA_PATHS[code].exists():
                previous = await asyncio.to_thread(read_json, code)
                if any(row["date"] not in prices for row in previous["data"]["history"]):
                    raise ValueError(f"ЦБ вернул неполную историю цен {code}.")
            history = [{"date": day, "value": prices[day]} for day in sorted(prices)]
            await asyncio.to_thread(save_data, code, {"code": code, "name": name, "history": history})
        except Exception:
            logger.exception("Не удалось обновить цены %s.", code)
