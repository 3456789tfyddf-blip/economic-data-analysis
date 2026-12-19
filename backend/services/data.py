"""Чтение локальных данных Банка России."""

import json
from calendar import monthrange
from datetime import date
from pathlib import Path

from ..config import BANKS_DIR, CURRENCIES_DIR, MACRO_DIR, METALS_DIR


DATA_PATHS: dict[str, Path] = {
    # Макроэкономика
    "rate": MACRO_DIR / "key_rate.json",
    "m2": MACRO_DIR / "money_supply.json",
    "loan": MACRO_DIR / "loans.json",
    "dep": MACRO_DIR / "deposits.json",
    # Валюты
    "usd": CURRENCIES_DIR / "usd.json",
    "eur": CURRENCIES_DIR / "eur.json",
    "cny": CURRENCIES_DIR / "cny.json",
    "gbp": CURRENCIES_DIR / "gbp.json",
    "kzt": CURRENCIES_DIR / "kzt.json",
    "kgs": CURRENCIES_DIR / "kgs.json",
    "byn": CURRENCIES_DIR / "byn.json",
    "uzs": CURRENCIES_DIR / "uzs.json",
    "jpy": CURRENCIES_DIR / "jpy.json",
    "aed": CURRENCIES_DIR / "aed.json",
    "try": CURRENCIES_DIR / "try.json",
    "inr": CURRENCIES_DIR / "inr.json",
    # Драгоценные металлы
    "au": METALS_DIR / "gold.json",
    "ag": METALS_DIR / "silver.json",
    "pt": METALS_DIR / "platinum.json",
    "pd": METALS_DIR / "palladium.json",
    # Банки по регистрационным номерам ЦБ
    "354": BANKS_DIR / "gazprombank.json",
    "436": BANKS_DIR / "bank_saint_petersburg.json",
    "705": BANKS_DIR / "sinara.json",
    "841": BANKS_DIR / "wb_bank.json",
    "963": BANKS_DIR / "sovcombank.json",
    "1000": BANKS_DIR / "vtb.json",
    "1326": BANKS_DIR / "alfa_bank.json",
    "1481": BANKS_DIR / "sberbank.json",
    "1927": BANKS_DIR / "modulbank.json",
    "1978": BANKS_DIR / "mkb.json",
    "2225": BANKS_DIR / "center_invest.json",
    "2268": BANKS_DIR / "mts_bank.json",
    "2275": BANKS_DIR / "uralsib.json",
    "2306": BANKS_DIR / "absolut_bank.json",
    "2312": BANKS_DIR / "dom_rf.json",
    "2440": BANKS_DIR / "metallinvestbank.json",
    "2546": BANKS_DIR / "novikombank.json",
    "2590": BANKS_DIR / "ak_bars.json",
    "2673": BANKS_DIR / "t_bank.json",
    "2707": BANKS_DIR / "loko_bank.json",
    "2733": BANKS_DIR / "primsotsbank.json",
    "2766": BANKS_DIR / "otp_bank.json",
    "2998": BANKS_DIR / "expobank.json",
    "3027": BANKS_DIR / "yandex_bank.json",
    "3255": BANKS_DIR / "zenit.json",
    "3311": BANKS_DIR / "credit_europe_bank.json",
    "3349": BANKS_DIR / "rosselkhozbank.json",
    "3354": BANKS_DIR / "renaissance_bank.json",
    "3542": BANKS_DIR / "ozon_bank.json",
    "3545": BANKS_DIR / "tochka.json",
}


def read_json(code: str) -> dict:
    """Читает файл показателя или банка и проверяет его общую структуру.
    code — код показателя в нижнем регистре или регистрационный номер банка строкой.
    Возвращает содержимое файла целиком, сохраняя исходные даты и единицы измерения.
    Вызывает ValueError для неизвестного кода или номера и OSError при ошибке чтения или структуры.
    """
    # 1. Находим путь по коду показателя или регистрационному номеру банка.
    path = DATA_PATHS.get(code)
    if path is None:
        raise ValueError(f"Неизвестный код показателя или регистрационный номер банка: {code}.")
    # 2. Читаем файл в UTF-8 и разбираем JSON.
    try:
        with path.open(encoding="utf-8") as file:
            content = json.load(file)
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
        raise OSError(f"Не удалось прочитать файл данных {path.name}.") from error
    # 3. Проверяем общие для всех файлов поля.
    if not isinstance(content, dict):
        raise OSError(f"В корне файла {path.name} ожидается объект JSON.")
    updated_at = content.get("updated_at")
    if not isinstance(updated_at, str) or not updated_at.strip():
        raise OSError(f"В файле {path.name} не указано время обновления updated_at.")
    if not isinstance(content.get("data"), dict):
        raise OSError(f"В файле {path.name} отсутствует объект data.")
    # 4. Возвращаем время обновления и все исходные данные без преобразований.
    return content


def filter_history(history: list[dict], start: date, end: date) -> list[dict]:
    """Отбирает наблюдения за период, сохраняя исходный порядок и поля записей.
    history — история показателя или банка из JSON-файла.
    start — первый день периода включительно.
    end — последний день периода включительно.
    Возвращает копии записей с полем date типа datetime.date или пустой список.
    Вызывает OSError, если дату наблюдения невозможно определить.
    """
    # 1. Собираем результат отдельно, чтобы не изменять исходную историю.
    result = []
    for row in history:
        # 2. Для показателя читаем дату, для банка определяем последний день квартала.
        try:
            if "date" in row:
                observation_date = date.fromisoformat(row["date"])
            else:
                year = row["year"]
                month = row["quarter"] * 3
                observation_date = date(year, month, monthrange(year, month)[1])
        except (KeyError, TypeError, ValueError, OverflowError) as error:
            raise OSError("Не удалось определить дату наблюдения в истории.") from error
        # 3. Включаем обе границы периода и сохраняем остальные поля без изменений.
        if start <= observation_date <= end:
            result.append({**row, "date": observation_date})
    return result
