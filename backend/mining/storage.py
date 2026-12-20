"""Сохранение локальных данных Банка России."""

import json
from datetime import datetime

from ..config import DATA_PATHS


def save_data(code: str, data: dict) -> None:
    """Сохраняет историю показателя или банка, заменяя файл только после полной записи."""
    # 1. Используем тот же путь, по которому сервисы читают данные.
    path = DATA_PATHS.get(code)
    if path is None:
        raise ValueError(f"Неизвестный код показателя или регистрационный номер банка: {code}.")
    # 2. Проверяем общие поля. Содержимое наблюдений проверяет сборщик.
    name = data.get("name")
    if not isinstance(name, str) or not name.strip():
        raise ValueError(f"Не указано название показателя или банка: {code}.")
    history = data.get("history")
    if not isinstance(history, list) or not history:
        raise ValueError(f"Ожидается непустой список наблюдений: {code}.")
    # 3. Время обновления файла может отличаться от даты последнего наблюдения.
    payload = {
        "updated_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "data": data,
    }
    # 4. Записываем данные рядом с основным файлом, пока API читает прежнюю версию.
    path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = path.with_suffix(".tmp")
    try:
        with temp_path.open("w", encoding="utf-8") as file:
            json.dump(payload, file, ensure_ascii=False, indent=2, allow_nan=False)
            file.write("\n")
        # 5. Заменяем основной файл только после закрытия временного.
        temp_path.replace(path)
    finally:
        # 6. При ошибке записи или замены удаляем незавершённую копию.
        temp_path.unlink(missing_ok=True)
