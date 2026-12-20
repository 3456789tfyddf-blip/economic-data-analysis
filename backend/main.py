"""Точка входа приложения. Запуск из корня проекта через python -m uvicorn backend.main:app."""

import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

from .config import ALLOWED_ORIGINS
from .mining.scheduler import mining
from .routers import banks, overview, research


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Запускает и останавливает фоновый сбор данных вместе с приложением."""
    # 1. Запускаем цикл в отдельной задаче, чтобы сервер мог принимать запросы.
    task = asyncio.create_task(mining())
    try:
        # 2. Пока приложение работает, задача продолжает выполняться.
        yield
    finally:
        # 3. Прерываем ожидание следующего запуска и дожидаемся остановки цикла.
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            # При штатной отмене задачи asyncio сообщает о ней через исключение.
            pass


# 1. Разрешаем обращения локального фронтенда к API.
app = FastAPI(title="Анализ экономических данных Банка России", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# 2. Подключаем маршруты с общим префиксом.
app.include_router(overview.router, prefix="/api")
app.include_router(banks.router, prefix="/api")
app.include_router(research.router, prefix="/api")


# 3. Возвращаем ошибки сервисов в одном формате без путей к файлам и трассировок.
@app.exception_handler(OSError)
@app.exception_handler(ValidationError)
@app.exception_handler(KeyError)
@app.exception_handler(IndexError)
def data_error(request: Request, error: Exception) -> JSONResponse:
    """Обрабатывает недоступные и повреждённые данные."""
    # 1. Не передаём клиенту внутреннее содержимое ошибочной записи.
    return JSONResponse(status_code=503, content={"detail": "Файл данных недоступен или повреждён."})


@app.exception_handler(LookupError)
def bank_error(request: Request, error: LookupError) -> JSONResponse:
    """Сообщает об отсутствии банка по регистрационному номеру."""
    # 1. Возвращаем сообщение сервиса о неизвестном номере.
    return JSONResponse(status_code=404, content={"detail": str(error)})


@app.exception_handler(ValueError)
def selection_error(request: Request, error: ValueError) -> JSONResponse:
    """Сообщает об ошибке выбора периода или показателей."""
    # 1. Передаём объяснение, почему расчёт с этими параметрами невозможен.
    return JSONResponse(status_code=422, content={"detail": str(error)})


# 4. Готовую сборку можно открыть на том же адресе, что и API.
FRONTEND_DIR = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if (FRONTEND_DIR / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIR / "assets"), name="assets")


@app.get("/", include_in_schema=False)
@app.get("/research", include_in_schema=False)
def frontend() -> FileResponse:
    """Отдаёт точку входа React при открытии обеих страниц напрямую."""
    # 1. Проверяем наличие сборки перед отправкой HTML.
    index = FRONTEND_DIR / "index.html"
    if not index.is_file():
        raise HTTPException(503, "Сначала выполните npm run build в каталоге frontend.")
    return FileResponse(index, headers={"Cache-Control": "no-cache"})
