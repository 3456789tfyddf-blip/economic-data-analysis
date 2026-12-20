"""Чтение локальных данных Банка России."""

import json
from calendar import monthrange
from datetime import date

from ..config import DATA_PATHS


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
