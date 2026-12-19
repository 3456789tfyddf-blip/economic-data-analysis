"""Пути к локальным данным и разрешённые адреса фронтенда."""

from pathlib import Path


DATA_DIR = Path(__file__).resolve().parent.parent / "data"
MACRO_DIR = DATA_DIR / "macro"
CURRENCIES_DIR = DATA_DIR / "currencies"
METALS_DIR = DATA_DIR / "metals"
BANKS_DIR = DATA_DIR / "banks"

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]
