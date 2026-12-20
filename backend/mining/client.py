"""Запросы к внешним API Банка России."""

import asyncio
import logging
from xml.etree import ElementTree as ET

import httpx

from ..config import MAX_RETRIES, REQUEST_DELAY, RETRY_DELAY, STATISTICS_URL


logger = logging.getLogger("uvicorn.error")

SOAP_NS = "http://schemas.xmlsoap.org/soap/envelope/"
CBR_NS = "http://web.cbr.ru/"


async def request(
    client: httpx.AsyncClient,
    method: str,
    url: str,
    **kwargs,
) -> httpx.Response:
    """Повторяет запрос при временных сбоях. Последнюю ошибку передаёт сборщику."""
    # 1. Разделяем последовательные запросы небольшой паузой.
    await asyncio.sleep(REQUEST_DELAY)
    retries = 0
    while True:
        try:
            # 2. Передаём параметры GET или тело и заголовки SOAP без изменений.
            response = await client.request(method, url, **kwargs)
            response.raise_for_status()
            return response
        except (httpx.TransportError, httpx.HTTPStatusError) as error:
            # 3. Из HTTP-ошибок повторяем только превышение лимита и временные сбои.
            if isinstance(error, httpx.HTTPStatusError):
                if error.response.status_code not in (429, 500, 502, 503, 504):
                    raise
            # 4. Первоначальный запрос в число повторов не входит.
            if retries >= MAX_RETRIES:
                raise
            retries += 1
            logger.warning(
                "%s %s — %s. Повтор %d из %d через %d с.",
                method, url, error, retries, MAX_RETRIES, RETRY_DELAY,
            )
            await asyncio.sleep(RETRY_DELAY)


async def get_json(
    client: httpx.AsyncClient,
    endpoint: str,
    params: dict | None = None,
) -> dict | list:
    """Получает данные из Statistics Universal API Банка России."""
    # 1. Дополняем базовый адрес именем эндпоинта.
    url = STATISTICS_URL + endpoint.lstrip("/")
    # 2. HTTPX добавит параметры в строку запроса и закодирует их значения.
    response = await request(client, "GET", url, params=params)
    # 3. Тело ответа уже загружено, осталось разобрать JSON.
    return response.json()


async def get_soap(
    client: httpx.AsyncClient,
    url: str,
    operation: str,
    params: dict[str, str] | None = None,
) -> ET.Element:
    """Вызывает метод DailyInfo или CreditOrgInfo и возвращает корень XML-ответа."""
    # 1. Создаём общую оболочку SOAP и помещаем вызов метода внутрь Body.
    envelope = ET.Element("soap:Envelope", {"xmlns:soap": SOAP_NS})
    body = ET.SubElement(envelope, "soap:Body")
    method = ET.SubElement(body, operation, {"xmlns": CBR_NS})
    # 2. Сохраняем порядок и регистр параметров из описания метода ЦБ.
    for name, value in (params or {}).items():
        ET.SubElement(method, name).text = value
    # 3. В заголовке SOAPAction указываем тот же метод, что и в XML.
    headers = {
        "Content-Type": "text/xml; charset=utf-8",
        "SOAPAction": f'"{CBR_NS}{operation}"',
    }
    content = ET.tostring(envelope, encoding="utf-8")
    # 4. При ошибке HTTP сервер может прислать пояснение в теле SOAP.
    try:
        response = await request(client, "POST", url, headers=headers, content=content)
    except httpx.HTTPStatusError as error:
        response = error.response
    # 5. Если вместо XML пришла страница ошибки, сохраняем исходный HTTP-статус.
    try:
        root = ET.fromstring(response.content)
    except ET.ParseError:
        response.raise_for_status()
        raise
    # 6. Проверяем Fault даже при HTTP 200. Данные разбирает сам сборщик.
    namespaces = {"soap": SOAP_NS}
    fault = root.find("soap:Body/soap:Fault", namespaces)
    if fault is not None:
        reason = fault.findtext("{*}faultstring") or "Причина не указана"
        raise ValueError(f"{operation} (HTTP {response.status_code}): SOAP Fault — {reason}")
    response.raise_for_status()
    if root.tag != f"{{{SOAP_NS}}}Envelope" or root.find("soap:Body/*", namespaces) is None:
        raise ValueError(f"{operation}: неверная структура SOAP-ответа")
    return root
