"""Настройки приложения, источники данных и пути к файлам."""

from datetime import date, timedelta, timezone
from pathlib import Path


# Источники данных Банка России.
DAILY_INFO_URL = "https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx"
STATISTICS_URL = "https://www.cbr.ru/dataservice/"
CREDIT_ORG_INFO_URL = "https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx"

# Начало дневных и месячных рядов. У банков отдельный квартальный период.
HISTORY_START = date(2014, 1, 1)
MOSCOW = timezone(timedelta(hours=3))

# Журнал запросов к ЦБ и результатов сбора.
MINING_LOG = Path(__file__).resolve().parent / "mining" / "mining.log"

# Общая пауза после завершения сбора по всем источникам.
MINING_INTERVAL_MINUTES = 60

# Тайм-аут сетевых операций и пауза перед новым запросом в секундах.
REQUEST_TIMEOUT = 30
REQUEST_DELAY = 0.7

# После первой неудачи повторяем запрос до трёх раз с паузой в минуту.
MAX_RETRIES = 3
RETRY_DELAY = 60

# Сервисы чтения и сборщики используют одни и те же пути.
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
MACRO_DIR = DATA_DIR / "macro"
CURRENCIES_DIR = DATA_DIR / "currencies"
METALS_DIR = DATA_DIR / "metals"
BANKS_DIR = DATA_DIR / "banks"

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

# Внутренние коды валют из справочника EnumValutesXML.
CURRENCIES = {
    "usd": ("R01235", "Доллар США"),
    "eur": ("R01239", "Евро"),
    "cny": ("R01375", "Китайский юань"),
    "gbp": ("R01035", "Фунт стерлингов"),
    "kzt": ("R01335", "Тенге"),
    "kgs": ("R01370", "Киргизский сом"),
    "byn": ("R01090B", "Белорусский рубль"),
    "uzs": ("R01717", "Узбекский сум"),
    "jpy": ("R01820", "Японская иена"),
    "aed": ("R01230", "Дирхам ОАЭ"),
    "try": ("R01700J", "Турецкая лира"),
    "inr": ("R01270", "Индийская рупия"),
}

# Номер металла в ответе DragMetDynamicXML.
METALS = {
    "1": ("au", "Золото"),
    "2": ("ag", "Серебро"),
    "3": ("pt", "Платина"),
    "4": ("pd", "Палладий"),
}

# Фиксированная выборка банков и общий период из раздела 8.7 docs/domain.md.
BANK_NAMES = {
    "354": "Газпромбанк",
    "436": "Банк Санкт-Петербург",
    "705": "Банк Синара",
    "841": "ВБ Банк",
    "963": "Совкомбанк",
    "1000": "ВТБ",
    "1326": "Альфа-Банк",
    "1481": "Сбербанк",
    "1927": "Модульбанк",
    "1978": "МКБ",
    "2225": "Центр-инвест",
    "2268": "МТС Банк",
    "2275": "Уралсиб",
    "2306": "Абсолют Банк",
    "2312": "Банк ДОМ.РФ",
    "2440": "Металлинвестбанк",
    "2546": "Новикомбанк",
    "2590": "Ак Барс",
    "2673": "Т-Банк",
    "2707": "Локо-Банк",
    "2733": "Примсоцбанк",
    "2766": "ОТП Банк",
    "2998": "Экспобанк",
    "3027": "Яндекс Банк",
    "3255": "Банк Зенит",
    "3311": "Кредит Европа Банк",
    "3349": "Россельхозбанк",
    "3354": "Ренессанс Банк",
    "3542": "Озон Банк",
    "3545": "Банк Точка",
}
BANK_START = date(2023, 7, 1)
BANK_QUARTERS = 12

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]
