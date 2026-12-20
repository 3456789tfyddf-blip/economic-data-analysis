"""Последовательное обновление локальных файлов Банка России."""

import asyncio
import logging
from os import getenv

import httpx

from ..config import BANK_NAMES, CURRENCIES, MINING_INTERVAL_MINUTES, REQUEST_TIMEOUT
from .banks import update_bank
from .currencies import update_currency
from .macro import update_deposits, update_key_rate, update_loans, update_money_supply
from .metals import update_metals


logger = logging.getLogger("uvicorn.error")


async def mining() -> None:
    """Запускает первый проход при старте, затем ждёт час после каждого прохода."""
    # 1. Для валют и банков передаём код. Все металлы приходят в одном ответе.
    tasks = [
        (update_key_rate, ()),
        (update_money_supply, ()),
        (update_loans, ()),
        (update_deposits, ()),
    ]
    for code in CURRENCIES:
        tasks.append((update_currency, (code,)))
    tasks.append((update_metals, ()))
    for number in BANK_NAMES:
        tasks.append((update_bank, (number,)))
    while True:
        # 2. Используем общий пул соединений до конца прохода.
        try:
            async with httpx.AsyncClient(
                timeout=REQUEST_TIMEOUT, follow_redirects=True, proxy=getenv("HTTPS_PROXY")
            ) as client:
                for update, args in tasks:
                    # 3. При ошибке сохраняем старый файл и переходим к следующему.
                    try:
                        await update(client, *args)
                        logger.info("Обработан запрос %s %s", update.__name__, " ".join(args))
                    except Exception:
                        logger.exception("Ошибка при выполнении %s %s", update.__name__, " ".join(args))
        except Exception:
            logger.exception("Ошибка HTTP-клиента при сборе данных ЦБ.")
        # 4. Пауза начинается только после завершения всех запросов и повторов.
        await asyncio.sleep(MINING_INTERVAL_MINUTES * 60)
