# Внешние API

[Предметная область](domain.md) описывает смысл показателей и расчёты. Запросы к Банку России проверялись отдельно от демоверсии. Примеры ответов приведены прямо под запросами. Большие ответы сокращены до подписанных фрагментов.

| Источник | Что получаем | Как запрашиваем |
| --- | --- | --- |
| [Statistics Universal API](#1-statistics-universal-api) | М2, задолженность по кредитам и составляющие депозитов | GET, ответ в JSON |
| [DailyInfo](#2-dailyinfo) | Ключевая ставка, справочник валют, история курсов и цен металлов | SOAP, ответ в XML |
| [CreditOrgInfo](#3-creditorginfo) | Справочник организаций, статусы и баланс каждого банка | SOAP, ответ в XML |
| [Архивы ЦБ](#37-архивы-форм-102-и-123) | Капитал и результаты всех выбранных банков | GET, таблицы DBF в RAR |

Команды приведены для PowerShell с `curl.exe`. В SOAP-запросах сохраняйте регистр названий методов и параметров.

## 1. Statistics Universal API

Базовый адрес — `https://www.cbr.ru/dataservice/`. [Документация Банка России](https://www.cbr.ru/statistics/data-service/APIdocumentation/).

Сначала через `/publications` находим категорию. Передаём её `id` в `/datasets` как `publicationId`. Затем в `/dataNew` указываем ту же категорию в `categoryId` и выбранный показатель в `i_ids`. Если идентификаторы уже известны, достаточно последнего запроса.

### 1.1. Список категорий — `GET /publications`

Метод возвращает список категорий статистики Банка России. Параметры не нужны.

У каждой категории есть идентификатор `id` и название `category_name`. Поле `parent_id` указывает на родительскую категорию. У категорий верхнего уровня `parent_id = -1`.

Для М2 и депозитов используем категорию «Структура денежной массы» (`5`), для кредитов — категории физлиц (`20`) и организаций с ИП (`22`).

**Дерево ресурсов**

В квадратных скобках указан `id` категории.

```text
Statistics Universal API
├── [1] Статистика процентных ставок
│   ├── [13] По кредитам
│   │   ├── [14] В целом по Российской Федерации
│   │   ├── [15] В территориальном разрезе
│   │   └── [16] В разрезе по видам экономической деятельности
│   └── [17] По депозитам
│       ├── [18] В целом по Российской Федерации
│       └── [19] В территориальном разрезе
├── [2] Статистика кредитования
│   ├── [20] По кредитам физическим лицам
│   ├── [21] По ипотечным жилищным кредитам
│   ├── [22] По кредитам юридическим лицам и индивидуальным предпринимателям (в т.ч. МСП)
│   └── [23] По кредитам субъектам МСП
├── [4] Денежно-кредитная статистика
│   └── [5] Структура денежной массы
├── [6] Статистика внешнего сектора
│   ├── [7] Платежный баланс Российской Федерации
│   │   ├── [8] Ключевые агрегаты
│   │   ├── [9] Счет текущих операций
│   │   ├── [10] Счет операций с капиталом
│   │   ├── [11] Финансовый счет
│   │   └── [12] Чистые ошибки и пропуски
│   └── [32] Основные производные показатели динамики обменного курса рубля
│       ├── [33] Номинальные курсы иностранных валют к рублю (рублей за единицу иностранной валюты) (ежемесячные данные)
│       ├── [34] Индексы обменного курса рубля (ежемесячные данные)
│       ├── [35] Номинальные курсы иностранных валют к рублю (рублей за единицу иностранной валюты) (ежеквартальные данные)
│       └── [36] Индексы обменного курса рубля (ежеквартальные данные)
└── [24] Мониторинг предприятий
    ├── [25] Данные мониторинга всего
    ├── [26] Участники опроса
    ├── [37] Факторы, ограничивающие инвестиционную деятельность предприятий
    └── [27] Данные мониторинга по группам предприятий
        ├── [28] Крупные
        ├── [29] Средние
        └── [30] Малые и микро
```

**Запрос**

```powershell
curl.exe -fsSL https://www.cbr.ru/dataservice/publications
```

**Ответ** — `200 OK`

```json
[
  {"id":1,"parent_id":-1,"category_name":"Статистика процентных ставок","NoActive":1},
  {"id":13,"parent_id":1,"category_name":"По кредитам","NoActive":1},
  {"id":14,"parent_id":13,"category_name":"В целом по Российской Федерации","NoActive":0},
  {"id":15,"parent_id":13,"category_name":"В территориальном разрезе","NoActive":0},
  {"id":16,"parent_id":13,"category_name":"В разрезе по видам экономической деятельности","NoActive":0},
  {"id":17,"parent_id":1,"category_name":"По депозитам","NoActive":1},
  {"id":18,"parent_id":17,"category_name":"В целом по Российской Федерации","NoActive":0},
  {"id":19,"parent_id":17,"category_name":"В территориальном разрезе","NoActive":0},
  {"id":2,"parent_id":-1,"category_name":"Статистика кредитования","NoActive":1},
  {"id":20,"parent_id":2,"category_name":"По кредитам физическим лицам","NoActive":0},
  {"id":21,"parent_id":2,"category_name":"По ипотечным жилищным кредитам","NoActive":0},
  {"id":22,"parent_id":2,"category_name":"По кредитам юридическим лицам и индивидуальным предпринимателям (в т.ч. МСП)","NoActive":0},
  {"id":23,"parent_id":2,"category_name":"По кредитам субъектам МСП","NoActive":0},
  {"id":4,"parent_id":-1,"category_name":"Денежно-кредитная статистика","NoActive":1},
  {"id":5,"parent_id":4,"category_name":"Структура денежной массы","NoActive":0},
  {"id":6,"parent_id":-1,"category_name":"Статистика внешнего сектора","NoActive":1},
  {"id":7,"parent_id":6,"category_name":"Платежный баланс Российской Федерации","NoActive":1},
  {"id":8,"parent_id":7,"category_name":"Ключевые агрегаты","NoActive":0},
  {"id":9,"parent_id":7,"category_name":"Счет текущих операций","NoActive":0},
  {"id":10,"parent_id":7,"category_name":"Счет операций с капиталом","NoActive":0},
  {"id":11,"parent_id":7,"category_name":"Финансовый счет","NoActive":0},
  {"id":12,"parent_id":7,"category_name":"Чистые ошибки и пропуски","NoActive":0},
  {"id":32,"parent_id":6,"category_name":"Основные производные показатели динамики обменного курса рубля","NoActive":1},
  {"id":33,"parent_id":32,"category_name":"Номинальные курсы иностранных валют к рублю (рублей за единицу иностранной валюты) (ежемесячные данные)","NoActive":0},
  {"id":34,"parent_id":32,"category_name":"Индексы обменного курса рубля (ежемесячные данные)","NoActive":0},
  {"id":35,"parent_id":32,"category_name":"Номинальные курсы иностранных валют к рублю (рублей за единицу иностранной валюты) (ежеквартальные данные)","NoActive":0},
  {"id":36,"parent_id":32,"category_name":"Индексы обменного курса рубля (ежеквартальные данные)","NoActive":0},
  {"id":24,"parent_id":-1,"category_name":"Мониторинг предприятий","NoActive":1},
  {"id":25,"parent_id":24,"category_name":"Данные мониторинга всего","NoActive":0},
  {"id":26,"parent_id":24,"category_name":"Участники опроса","NoActive":0},
  {"id":37,"parent_id":24,"category_name":"Факторы, ограничивающие инвестиционную деятельность предприятий","NoActive":0},
  {"id":27,"parent_id":24,"category_name":"Данные мониторинга по группам предприятий","NoActive":1},
  {"id":28,"parent_id":27,"category_name":"Крупные","NoActive":0},
  {"id":29,"parent_id":27,"category_name":"Средние","NoActive":0},
  {"id":30,"parent_id":27,"category_name":"Малые и микро","NoActive":0}
]
```

### 1.2. Показатели категории — `GET /datasets`

По идентификатору категории `publicationId` получаем список показателей. Поле `id` из ответа передаём в `i_ids` при запросе значений. По `full_name` проверяем, кого охватывает показатель. Поле `reporting` отличает остаток на отчётную дату (`date`) от величины за период (`period`).

#### 1.2.1. Структура денежной массы

Для `publicationId=5` получаем четыре показателя. В запросах значений используем М1 (`6`), М2 (`7`) и М2Х (`8`).

**Запрос**

```powershell
curl.exe -fsSL "https://www.cbr.ru/dataservice/datasets?publicationId=5"
```

<details>
<summary>Полный ответ · 200 OK</summary>

```json
[
  {"id":5,"parent_id":-1,"name":"Денежный агрегат М0","full_name":"Денежный агрегат М0","type":4,"reporting":"date","link":"/statistics/macro_itm/dkfs/#a_128613file","updated_time":"2026-11-24T00:00:00"},
  {"id":6,"parent_id":-1,"name":"Денежный агрегат М1","full_name":"Денежный агрегат М1","type":2,"reporting":"date","link":"/statistics/macro_itm/dkfs/#a_128613file","updated_time":"2026-11-24T00:00:00"},
  {"id":7,"parent_id":-1,"name":"Денежный агрегат М2","full_name":"Денежный агрегат М2","type":2,"reporting":"date","link":"/statistics/macro_itm/dkfs/#a_128613file","updated_time":"2026-11-24T00:00:00"},
  {"id":8,"parent_id":-1,"name":"Широкая денежная масса","full_name":"Широкая денежная масса","type":2,"reporting":"date","link":"/statistics/macro_itm/dkfs/#a_128613file","updated_time":"2026-11-24T00:00:00"}
]
```

</details>

#### 1.2.2. Кредиты физическим лицам

Для `publicationId=20` выбираем «Задолженность по кредитам» (`id=42`, `reporting=date`).

**Запрос**

```powershell
curl.exe -fsSL "https://www.cbr.ru/dataservice/datasets?publicationId=20"
```

<details>
<summary>Полный ответ · 200 OK</summary>

```json
[
  {"id":41,"parent_id":-1,"name":"Объем кредитов","full_name":"Объем кредитов, предоставленных физическим лицам-резидентам","type":1,"reporting":"period","link":"/statistics/bank_sector/sors/#a_63214","updated_time":"2026-12-01T00:00:00"},
  {"id":42,"parent_id":-1,"name":"Задолженность по кредитам","full_name":"Задолженность по кредитам, предоставленным физическим лицам-резидентам","type":1,"reporting":"date","link":"/statistics/bank_sector/sors/#a_63214","updated_time":"2026-12-01T00:00:00"},
  {"id":43,"parent_id":-1,"name":"Просроченная задолженность по кредитам","full_name":"Просроченная задолженность по кредитам, предоставленным физическим лицам-резидентам","type":1,"reporting":"date","link":"/statistics/bank_sector/sors/#a_63214","updated_time":"2026-12-01T00:00:00"}
]
```

</details>

#### 1.2.3. Кредиты организациям и ИП

Для `publicationId=22` выбираем «Задолженность по кредитам» (`id=50`, `reporting=date`).

**Запрос**

```powershell
curl.exe -fsSL "https://www.cbr.ru/dataservice/datasets?publicationId=22"
```

<details>
<summary>Полный ответ · 200 OK</summary>

```json
[
  {"id":49,"parent_id":-1,"name":"Объем кредитов","full_name":"Объем кредитов, предоставленных юридическим лицам - резидентам и индивидуальным предпринимателям","type":1,"reporting":"period","link":"/statistics/bank_sector/sors/#a_67568","updated_time":"2026-12-10T00:00:00"},
  {"id":50,"parent_id":-1,"name":"Задолженность по кредитам","full_name":"Задолженность по кредитам, предоставленным юридическим лицам - резидентам и индивидуальным предпринимателям","type":1,"reporting":"date","link":"/statistics/bank_sector/sors/#a_67572","updated_time":"2026-12-10T00:00:00"},
  {"id":51,"parent_id":-1,"name":"Просроченная задолженность по кредитам","full_name":"Просроченная задолженность по кредитам, предоставленным юридическим лицам - резидентам и индивидуальным предпринимателям","type":1,"reporting":"date","link":"/statistics/bank_sector/sors/#a_67572","updated_time":"2026-12-10T00:00:00"}
]
```

</details>

<a id="monthly-values"></a>

### 1.3. Месячные значения — `GET /dataNew`

Метод возвращает значения показателей и расшифровку выбранных разрезов.

**Параметры запроса**

| Параметр | Что передаём |
| --- | --- |
| `categoryId` | Идентификатор категории из дерева в разделе 1.1. |
| `y1`, `y2` | Первый и последний год периода включительно. Для одного года значения совпадают. |
| `i_ids` | Идентификатор показателя из раздела 1.2. Для нескольких показателей повторяем параметр. |
| `m1_ids` | Для кредитов выбираем территорию. Для денежной массы пропускаем. |
| `m2_ids` | Итог или отдельная составляющая показателя. Для нескольких значений повторяем параметр, как в разделе 1.3.3. |

**Как читать ответ**

В `RowData` лежат наблюдения. Поле `obs_val` содержит значение, `date` — отчётную дату, `periodicity` — периодичность. В `Links` указаны названия показателей, разрезов и единиц измерения (`un_name`). Сопоставляем записи по `indicator_id`, `measure1_id`, `measure2_id` и `unit_id`.

В примерах за один год ЦБ вернул 12 отчётных дат с 1 февраля по 1 января следующего года. Порядок записей в `RowData` не хронологический.

<details>
<summary>Справочник значений m2_ids для категории 5</summary>

Идентификатор строки зависит от показателя. Например, `i_ids=7&m2_ids=12` возвращает итог М2, а `i_ids=7&m2_ids=22` — другие рублёвые депозиты домашних хозяйств. Прочерк означает, что строку отдельно не запрашиваем.

**М1 — `i_ids=6`**

| `m2_ids` | Строка | Запрос |
| ---: | --- | --- |
| 12 | Всего | — |
| 13 | Денежный агрегат М0 | — |
| 14 | Переводные депозиты других финансовых организаций | 1.3.3 |
| 15 | Переводные депозиты нефинансовых организаций | 1.3.3 |
| 16 | Переводные депозиты домашних хозяйств | 1.3.3 |

**М2 — `i_ids=7`**

| `m2_ids` | Строка | Запрос |
| ---: | --- | --- |
| 12 | Всего | 1.3.1 |
| 19 | Денежный агрегат М1 | — |
| 20 | Другие депозиты других финансовых организаций | 1.3.3 |
| 21 | Другие депозиты нефинансовых организаций | 1.3.3 |
| 22 | Другие депозиты домашних хозяйств | 1.3.3 |

**М2Х — `i_ids=8`**

| `m2_ids` | Строка | Запрос |
| ---: | --- | --- |
| 12 | Всего | — |
| 23 | Денежный агрегат М2 | — |
| 24 | Депозиты в иностранной валюте других финансовых организаций | 1.3.3 |
| 25 | Депозиты в иностранной валюте нефинансовых организаций | 1.3.3 |
| 26 | Депозиты в иностранной валюте домашних хозяйств | 1.3.3 |
| 27 | Депозитные и сберегательные сертификаты | — |

</details>

#### 1.3.1. Денежная масса М2 — `M2`

В категории `5` выбираем показатель `7` и строку «Всего» (`m2_ids=12`). В ответе за 2025 год — 12 значений М2 в млрд ₽, по одному на каждый месяц.

**Запрос**

```powershell
curl.exe -fsSL "https://www.cbr.ru/dataservice/dataNew?categoryId=5&y1=2025&y2=2025&i_ids=7&m2_ids=12"
```

<details>
<summary>Полный ответ · 200 OK</summary>

```json
{
  "RowData": [
    {"id":10007451,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":117537.1000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10007447,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":116577.8000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10007457,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":129886.4000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10011742,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":120244.8000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10011744,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":121453.7000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10009763,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":121793.1000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10007455,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":123312.3000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10007453,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":119285.2000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10011957,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":124995.5000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10007449,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":116499.0000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10011955,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":118211.4000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10009761,"indicator_id":7,"measure1_id":null,"measure2_id":12,"unit_id":3,"obs_val":117697.6000,"date":"2025-03-01T00:00:00","periodicity":"month"}
  ],
  "Links": [
    {"indicator_id":7,"indicator_parent":-1,"measure1_id":null,"measure2_id":12,"unit_id":3,"indicator_name":"Денежный агрегат М2","measure1_name":null,"measure2_name":"Всего","un_name":"млрд руб."}
  ]
}
```

</details>

#### 1.3.2. Кредиты — `LOAN`

Для физлиц используем `categoryId=20&i_ids=42`, для организаций и ИП — `categoryId=22&i_ids=50`. В обоих запросах выбираем всю Россию (`m1_ids=22`) и итог по всем валютам (`m2_ids=35`). Единица измерения — млн ₽.

За 2025 год каждый из двух запросов возвращает 12 месячных значений. Отчётные даты в обоих ответах совпадают.

**Физические лица**

**Запрос**

```powershell
curl.exe -fsSL "https://www.cbr.ru/dataservice/dataNew?categoryId=20&y1=2025&y2=2025&i_ids=42&m1_ids=22&m2_ids=35"
```

<details>
<summary>Полный ответ · 200 OK</summary>

```json
{
  "RowData": [
    {"id":3223521,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":34685101.0000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":3223524,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":36030312.0000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":3223523,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":35657960.0000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":3220969,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":35110119.0000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":3221219,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":34815608.0000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":3223520,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":34652400.0000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":3223522,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":34837725.0000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":3221220,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":35863355.0000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":3220968,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":34656777.0000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":3221746,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":34792201.0000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":3221747,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":35339043.0000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":3223519,"indicator_id":42,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":34766820.0000,"date":"2025-02-01T00:00:00","periodicity":"month"}
  ],
  "Links": [
    {"indicator_id":42,"indicator_parent":-1,"measure1_id":22,"measure2_id":35,"unit_id":6,"indicator_name":"Задолженность по кредитам","measure1_name":"Российская Федерация","measure2_name":"Всего","un_name":"млн руб."}
  ]
}
```

</details>

**Юридические лица и ИП**

**Запрос**

```powershell
curl.exe -fsSL "https://www.cbr.ru/dataservice/dataNew?categoryId=22&y1=2025&y2=2025&i_ids=50&m1_ids=22&m2_ids=35"
```

<details>
<summary>Полный ответ · 200 OK</summary>

```json
{
  "RowData": [
    {"id":10255647,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":76471037.0000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10260580,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":80744404.0000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10262455,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":78659225.0000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10223165,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":76215638.0000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10258304,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":77220396.0000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10225034,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":84950836.0000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10223623,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":82716928.0000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10257849,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":75753369.0000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10223223,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":77783537.0000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10256722,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":77055646.0000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10258184,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":79684852.0000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10258171,"indicator_id":50,"measure1_id":22,"measure2_id":35,"unit_id":6,"obs_val":83998237.0000,"date":"2025-12-01T00:00:00","periodicity":"month"}
  ],
  "Links": [
    {"indicator_id":50,"indicator_parent":-1,"measure1_id":22,"measure2_id":35,"unit_id":6,"indicator_name":"Задолженность по кредитам","measure1_name":"Российская Федерация","measure2_name":"Всего","un_name":"млн руб."}
  ]
}
```

</details>

#### 1.3.3. Депозиты — `DEP`

В категории `5` запрашиваем три показателя и девять строк. В таблице приведены значения `m2_ids` для каждого сектора.

| Составляющая | `i_ids` | Другие финансовые организации | Нефинансовые организации | Домашние хозяйства |
| --- | --- | --- | --- | --- |
| Переводные депозиты в рублях | 6 | 14 | 15 | 16 |
| Другие депозиты в рублях | 7 | 20 | 21 | 22 |
| Депозиты в иностранной валюте | 8 | 24 | 25 | 26 |

В ответе за 2025 год — 108 наблюдений в `RowData` (9 составляющих × 12 месяцев) и 9 записей в `Links`. Все суммы указаны в млрд ₽.

**Запрос**

```powershell
curl.exe -fsSL "https://www.cbr.ru/dataservice/dataNew?categoryId=5&y1=2025&y2=2025&i_ids=6&i_ids=7&i_ids=8&m2_ids=14&m2_ids=15&m2_ids=16&m2_ids=20&m2_ids=21&m2_ids=22&m2_ids=24&m2_ids=25&m2_ids=26"
```

<details>
<summary>Полный ответ · 200 OK</summary>

```json
{
  "RowData": [
    {"id":10008575,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3733.6000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10009622,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":19595.9000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10010249,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":410.0000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10012272,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":16478.2000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10012499,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5929.6000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10013287,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":16191.9000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10006835,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":9713.1000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10006986,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1587.4000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10007070,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":39987.5000,"date":"2025-02-01T00:00:00","periodicity":"month"},
    {"id":10008440,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5838.5000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10008510,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3242.2000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10009043,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":288.4000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10010001,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":18616.9000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10011825,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":18333.3000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10012704,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1491.4000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10013533,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":15827.2000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10007023,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":8703.0000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10007216,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":43198.6000,"date":"2025-08-01T00:00:00","periodicity":"month"},
    {"id":10007217,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":43328.4000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10007024,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":10202.4000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10013534,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":15870.7000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10012705,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1523.2000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10011826,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":18408.8000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10010002,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":19086.9000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10009044,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":299.8000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10008511,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3330.8000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10008441,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5959.9000,"date":"2025-10-01T00:00:00","periodicity":"month"},
    {"id":10007350,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":10122.3000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10008579,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3468.9000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10009626,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":19886.5000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10010486,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":276.6000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10012276,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":18391.9000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10012503,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5886.4000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10013291,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":16086.9000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10006990,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1598.3000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10007074,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":44056.1000,"date":"2025-11-01T00:00:00","periodicity":"month"},
    {"id":10007727,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":8821.1000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10007875,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":43344.5000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10008151,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5936.0000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10008664,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3197.1000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10009600,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":19581.3000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10009668,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1631.5000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10012290,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":18359.0000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10012860,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":270.9000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10013615,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":15786.4000,"date":"2025-09-01T00:00:00","periodicity":"month"},
    {"id":10008577,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3191.4000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10009624,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":18764.3000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10010484,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":279.1000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10012274,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":17568.8000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10012501,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5495.5000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10013289,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":15449.2000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10006837,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":8449.8000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10006988,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1473.7000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10007072,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":42246.2000,"date":"2025-05-01T00:00:00","periodicity":"month"},
    {"id":10007606,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":9938.2000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10007846,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":44223.8000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10007937,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":275.7000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10008565,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5987.0000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10008611,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3436.6000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10009553,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":20790.0000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10011781,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":18189.7000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10013386,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1580.8000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10007087,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":16735.8000,"date":"2025-12-01T00:00:00","periodicity":"month"},
    {"id":10007349,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":8206.2000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10008578,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3101.0000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10009625,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":18253.9000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10010485,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":284.8000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10012275,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":18054.3000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10012502,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5829.0000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10013290,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":16137.5000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10006989,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1535.0000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10007073,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":42774.0000,"date":"2025-07-01T00:00:00","periodicity":"month"},
    {"id":10007726,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":8861.7000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10007874,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":40805.3000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10008150,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5878.6000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10008663,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3354.5000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10009599,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":19427.0000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10009667,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1538.0000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10012289,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":16790.2000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10012537,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":303.7000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10013614,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":16623.2000,"date":"2025-03-01T00:00:00","periodicity":"month"},
    {"id":10008576,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3227.4000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10009623,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":18228.3000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10010483,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":292.6000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10012273,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":16800.3000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10012500,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5683.2000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10013288,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":16420.7000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10006836,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":8566.2000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10006987,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1517.1000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10007071,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":41452.6000,"date":"2025-04-01T00:00:00","periodicity":"month"},
    {"id":10007086,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":15900.0000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10013385,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1430.2000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10011780,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":17544.9000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10008610,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3090.7000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10009552,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":18772.6000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10007605,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":8275.4000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10007845,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":42502.4000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10007936,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":270.9000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10008564,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":5554.5000,"date":"2025-06-01T00:00:00","periodicity":"month"},
    {"id":10007351,"indicator_id":8,"measure1_id":null,"measure2_id":25,"unit_id":3,"obs_val":9859.4000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10008580,"indicator_id":8,"measure1_id":null,"measure2_id":26,"unit_id":3,"obs_val":3450.7000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10009627,"indicator_id":7,"measure1_id":null,"measure2_id":21,"unit_id":3,"obs_val":21949.0000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10010487,"indicator_id":8,"measure1_id":null,"measure2_id":24,"unit_id":3,"obs_val":271.9000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10012504,"indicator_id":7,"measure1_id":null,"measure2_id":20,"unit_id":3,"obs_val":6245.3000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10012841,"indicator_id":6,"measure1_id":null,"measure2_id":16,"unit_id":3,"obs_val":20378.4000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10013292,"indicator_id":6,"measure1_id":null,"measure2_id":15,"unit_id":3,"obs_val":15874.3000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10006804,"indicator_id":6,"measure1_id":null,"measure2_id":14,"unit_id":3,"obs_val":1454.1000,"date":"2026-01-01T00:00:00","periodicity":"month"},
    {"id":10007075,"indicator_id":7,"measure1_id":null,"measure2_id":22,"unit_id":3,"obs_val":45751.1000,"date":"2026-01-01T00:00:00","periodicity":"month"}
  ],
  "Links": [
    {"indicator_id":7,"indicator_parent":-1,"measure1_id":null,"measure2_id":20,"unit_id":3,"indicator_name":"Денежный агрегат М2","measure1_name":null,"measure2_name":"Другие депозиты других финансовых организаций","un_name":"млрд руб."},
    {"indicator_id":7,"indicator_parent":-1,"measure1_id":null,"measure2_id":22,"unit_id":3,"indicator_name":"Денежный агрегат М2","measure1_name":null,"measure2_name":"Другие депозиты домашних хозяйств","un_name":"млрд руб."},
    {"indicator_id":7,"indicator_parent":-1,"measure1_id":null,"measure2_id":21,"unit_id":3,"indicator_name":"Денежный агрегат М2","measure1_name":null,"measure2_name":"Другие депозиты нефинансовых организаций","un_name":"млрд руб."},
    {"indicator_id":6,"indicator_parent":-1,"measure1_id":null,"measure2_id":16,"unit_id":3,"indicator_name":"Денежный агрегат М1","measure1_name":null,"measure2_name":"Переводные депозиты домашних хозяйств","un_name":"млрд руб."},
    {"indicator_id":6,"indicator_parent":-1,"measure1_id":null,"measure2_id":14,"unit_id":3,"indicator_name":"Денежный агрегат М1","measure1_name":null,"measure2_name":"Переводные депозиты других финансовых организаций","un_name":"млрд руб."},
    {"indicator_id":8,"indicator_parent":-1,"measure1_id":null,"measure2_id":26,"unit_id":3,"indicator_name":"Широкая денежная масса","measure1_name":null,"measure2_name":"Депозиты в иностранной валюте домашних хозяйств","un_name":"млрд руб."},
    {"indicator_id":8,"indicator_parent":-1,"measure1_id":null,"measure2_id":25,"unit_id":3,"indicator_name":"Широкая денежная масса","measure1_name":null,"measure2_name":"Депозиты в иностранной валюте нефинансовых организаций","un_name":"млрд руб."},
    {"indicator_id":6,"indicator_parent":-1,"measure1_id":null,"measure2_id":15,"unit_id":3,"indicator_name":"Денежный агрегат М1","measure1_name":null,"measure2_name":"Переводные депозиты нефинансовых организаций","un_name":"млрд руб."},
    {"indicator_id":8,"indicator_parent":-1,"measure1_id":null,"measure2_id":24,"unit_id":3,"indicator_name":"Широкая денежная масса","measure1_name":null,"measure2_name":"Депозиты в иностранной валюте других финансовых организаций","un_name":"млрд руб."}
  ]
}
```

</details>

## 2. DailyInfo

DailyInfo принимает SOAP-запросы по адресу `https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx`. Для вызова метода отправляем `POST`. Имя операции указываем в заголовке `SOAPAction` и в XML внутри `soap:Body`.

### 2.1. Ключевая ставка — `KeyRateXML`

[KeyRateXML](https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx?op=KeyRateXML) возвращает значения ключевой ставки за выбранный период. В теле запроса передаём две границы в формате `YYYY-MM-DDT00:00:00`. Регистр букв в названиях параметров важен.

| Параметр | Назначение |
| --- | --- |
| `fromDate` | Начало периода |
| `ToDate` | Конец периода |

Внутри `KeyRateXMLResult → KeyRate` каждый элемент `KR` содержит одно наблюдение. Поле `DT` — дата со смещением `+03:00`, `Rate` — ставка в процентах годовых.

В примере запрашиваем период с пятницы по вторник. Обе границы вошли в ответ. ЦБ вернул три записи от новой к старой, без субботы и воскресенья. В понедельник и вторник ставка совпадает. Метод возвращает и те дни, когда ставка не менялась.

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <KeyRateXML xmlns="http://web.cbr.ru/">
      <fromDate>2025-06-06T00:00:00</fromDate>
      <ToDate>2025-06-10T00:00:00</ToDate>
    </KeyRateXML>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/KeyRateXML"' `
  --data-binary '@-'
```

**Ответ** — `200 OK`

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap:Body>
    <KeyRateXMLResponse xmlns="http://web.cbr.ru/">
      <KeyRateXMLResult>
        <KeyRate xmlns="">
          <KR>
            <DT>2025-06-10T00:00:00+03:00</DT>
            <Rate>20.00</Rate>
          </KR>
          <KR>
            <DT>2025-06-09T00:00:00+03:00</DT>
            <Rate>20.00</Rate>
          </KR>
          <KR>
            <DT>2025-06-06T00:00:00+03:00</DT>
            <Rate>21.00</Rate>
          </KR>
        </KeyRate>
      </KeyRateXMLResult>
    </KeyRateXMLResponse>
  </soap:Body>
</soap:Envelope>
```

### 2.2. Справочник валют — `EnumValutesXML`

[EnumValutesXML](https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx?op=EnumValutesXML) возвращает названия валют, их коды и номиналы. Курсов в ответе нет.

Единственный параметр `Seld` выбирает [список валют по частоте котировки](https://www.cbr.ru/development/DWS/). Для ежедневных котировок передаём `false`, для ежемесячных — `true`.

В ответе на запрос с `Seld=false` внутри `EnumValutesXMLResult → ValuteData` пришло 83 элемента `EnumValutes`. Каждый описывает одну запись справочника.

| Поле | Содержание |
| --- | --- |
| `Vcode` | Внутренний код записи ЦБ для запроса истории курса |
| `Vname`, `VEngname` | Названия на русском и английском языках |
| `Vnom` | Количество единиц валюты, для которого указан курс |
| `VcommonCode` | Общий код, связывающий записи одной валюты |
| `VnumCode`, `VcharCode` | Числовой и буквенный коды ISO. В двух записях эти поля отсутствуют. |

**Как найти нужную запись**

Убираем пробелы по краям текстовых полей и ищем валюту по `VcharCode`. Например, названию «Белорусский рубль» соответствуют две записи. У `BYR` и `BYN` общий `VcommonCode=R01090`, но для `BYN` нужен именно `Vcode=R01090B`.

**Коды валют из [каталога приложения](../frontend/src/api/client.ts)**

| `VcharCode` | `Vname` | `Vcode` | `Vnom` |
| --- | --- | --- | ---: |
| USD | Доллар США | `R01235` | 1 |
| EUR | Евро | `R01239` | 1 |
| CNY | Юань | `R01375` | 1 |
| GBP | Фунт стерлингов | `R01035` | 1 |
| KZT | Тенге | `R01335` | 100 |
| KGS | Сом | `R01370` | 100 |
| BYN | Белорусский рубль | `R01090B` | 1 |
| UZS | Узбекский сум | `R01717` | 10000 |
| JPY | Иена | `R01820` | 100 |
| AED | Дирхам ОАЭ | `R01230` | 1 |
| TRY | Турецкая лира | `R01700J` | 10 |
| INR | Индийская рупия | `R01270` | 100 |

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <EnumValutesXML xmlns="http://web.cbr.ru/">
      <Seld>false</Seld>
    </EnumValutesXML>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/EnumValutesXML"' `
  --data-binary '@-'
```

**Фрагмент ответа** — `200 OK`

Три записи из 83. Для удобства чтения убраны пробелы справа внутри полей.

```xml
<ValuteData xmlns="">
  <EnumValutes>
    <Vcode>R01090</Vcode>
    <Vname>Белорусский рубль</Vname>
    <VEngname>Belarusian Ruble</VEngname>
    <Vnom>10000</Vnom>
    <VcommonCode>R01090</VcommonCode>
    <VnumCode>974</VnumCode>
    <VcharCode>BYR</VcharCode>
  </EnumValutes>
  <EnumValutes>
    <Vcode>R01090B</Vcode>
    <Vname>Белорусский рубль</Vname>
    <VEngname>Belarusian Ruble</VEngname>
    <Vnom>1</Vnom>
    <VcommonCode>R01090</VcommonCode>
    <VnumCode>933</VnumCode>
    <VcharCode>BYN</VcharCode>
  </EnumValutes>
  <EnumValutes>
    <Vcode>R01335</Vcode>
    <Vname>Тенге</Vname>
    <VEngname>Tenge</VEngname>
    <Vnom>100</Vnom>
    <VcommonCode>R01335</VcommonCode>
    <VnumCode>398</VnumCode>
    <VcharCode>KZT</VcharCode>
  </EnumValutes>
</ValuteData>
```

### 2.3. История курса одной валюты — `GetCursDynamicXML`

[GetCursDynamicXML](https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx?op=GetCursDynamicXML) возвращает котировки одной валюты за выбранный период. Для тенге находим в справочнике из раздела 2.2 запись с `VcharCode=KZT` и передаём её `Vcode` в параметр `ValutaCode`.

| Параметр | Назначение | Значение в примере |
| --- | --- | --- |
| `FromDate` | Начало периода | `2025-06-06T00:00:00` |
| `ToDate` | Конец периода | `2025-06-10T00:00:00` |
| `ValutaCode` | Внутренний код валюты ЦБ | `R01335` |

Внутри `GetCursDynamicXMLResult → ValuteData` каждый элемент `ValuteCursDynamic` содержит одну котировку.

| Поле | Что означает |
| --- | --- |
| `CursDate` | Дата котировки со смещением `+03:00` |
| `Vcode` | Внутренний код валюты на эту дату |
| `Vnom` | Номинал в единицах валюты |
| `Vcurs` | Стоимость всего номинала в рублях |
| `VunitRate` | Стоимость одной единицы валюты в рублях |

За пять календарных дней с пятницы по вторник пришли три котировки в хронологическом порядке. В ответе есть суббота, а за воскресенье и понедельник отдельных записей нет.

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <GetCursDynamicXML xmlns="http://web.cbr.ru/">
      <FromDate>2025-06-06T00:00:00</FromDate>
      <ToDate>2025-06-10T00:00:00</ToDate>
      <ValutaCode>R01335</ValutaCode>
    </GetCursDynamicXML>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/GetCursDynamicXML"' `
  --data-binary '@-'
```

**Ответ** — `200 OK`

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap:Body>
    <GetCursDynamicXMLResponse xmlns="http://web.cbr.ru/">
      <GetCursDynamicXMLResult>
        <ValuteData xmlns="">
          <ValuteCursDynamic>
            <CursDate>2025-06-06T00:00:00+03:00</CursDate>
            <Vcode>R01335</Vcode>
            <Vnom>100</Vnom>
            <Vcurs>15.4645</Vcurs>
            <VunitRate>0.154645</VunitRate>
          </ValuteCursDynamic>
          <ValuteCursDynamic>
            <CursDate>2025-06-07T00:00:00+03:00</CursDate>
            <Vcode>R01335</Vcode>
            <Vnom>100</Vnom>
            <Vcurs>15.5178</Vcurs>
            <VunitRate>0.155178</VunitRate>
          </ValuteCursDynamic>
          <ValuteCursDynamic>
            <CursDate>2025-06-10T00:00:00+03:00</CursDate>
            <Vcode>R01335</Vcode>
            <Vnom>100</Vnom>
            <Vcurs>15.5147</Vcurs>
            <VunitRate>0.155147</VunitRate>
          </ValuteCursDynamic>
        </ValuteData>
      </GetCursDynamicXMLResult>
    </GetCursDynamicXMLResponse>
  </soap:Body>
</soap:Envelope>
```

### 2.4. Учётные цены драгоценных металлов — `DragMetDynamicXML`

[DragMetDynamicXML](https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx?op=DragMetDynamicXML) возвращает цены всех четырёх металлов за один запрос. Передаём только границы периода.

| Параметр | Назначение | Значение в примере |
| --- | --- | --- |
| `fromDate` | Начало периода | `2025-06-06T00:00:00` |
| `ToDate` | Конец периода | `2025-06-10T00:00:00` |

**Регистр важен.** В этом методе `fromDate` начинается со строчной буквы. При проверке с `FromDate`, как в запросе курса валюты, сервер вернул HTTP 200 и элемент `<Error />` внутри `DragMetall`. При обработке ответа проверяем и статус, и содержимое XML.

Внутри `DragMetDynamicXMLResult → DragMetall` каждый элемент `DrgMet` содержит цену одного металла на одну дату.

| Поле | Что означает |
| --- | --- |
| `DateMet` | Дата действия цены со смещением `+03:00` |
| `CodMet` | Числовой код металла |
| `price` | Учётная цена одного грамма в рублях |

По [коду металла](https://www.cbr.ru/development/DWS/) разделяем ответ на четыре ряда.

| `CodMet` | Металл | Код в приложении |
| ---: | --- | --- |
| 1 | Золото | `Au` |
| 2 | Серебро | `Ag` |
| 3 | Платина | `Pt` |
| 4 | Палладий | `Pd` |

За пять календарных дней пришло 12 записей. На пятницу, субботу и вторник приходится по четыре цены. За воскресенье и понедельник отдельных записей нет.

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <DragMetDynamicXML xmlns="http://web.cbr.ru/">
      <fromDate>2025-06-06T00:00:00</fromDate>
      <ToDate>2025-06-10T00:00:00</ToDate>
    </DragMetDynamicXML>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/DragMetDynamicXML"' `
  --data-binary '@-'
```

**Ответ** — `200 OK`

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap:Body>
    <DragMetDynamicXMLResponse xmlns="http://web.cbr.ru/">
      <DragMetDynamicXMLResult>
        <DragMetall xmlns="">
          <DrgMet>
            <DateMet>2025-06-06T00:00:00+03:00</DateMet>
            <CodMet>1</CodMet>
            <price>8559.5300</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-06T00:00:00+03:00</DateMet>
            <CodMet>2</CodMet>
            <price>87.3900</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-06T00:00:00+03:00</DateMet>
            <CodMet>3</CodMet>
            <price>2744.9700</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-06T00:00:00+03:00</DateMet>
            <CodMet>4</CodMet>
            <price>2544.0000</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-07T00:00:00+03:00</DateMet>
            <CodMet>1</CodMet>
            <price>8589.6500</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-07T00:00:00+03:00</DateMet>
            <CodMet>2</CodMet>
            <price>91.1100</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-07T00:00:00+03:00</DateMet>
            <CodMet>3</CodMet>
            <price>2886.4600</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-07T00:00:00+03:00</DateMet>
            <CodMet>4</CodMet>
            <price>2581.0200</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-10T00:00:00+03:00</DateMet>
            <CodMet>1</CodMet>
            <price>8499.6000</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-10T00:00:00+03:00</DateMet>
            <CodMet>2</CodMet>
            <price>92.0900</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-10T00:00:00+03:00</DateMet>
            <CodMet>3</CodMet>
            <price>2969.8600</price>
          </DrgMet>
          <DrgMet>
            <DateMet>2025-06-10T00:00:00+03:00</DateMet>
            <CodMet>4</CodMet>
            <price>2621.2100</price>
          </DrgMet>
        </DragMetall>
      </DragMetDynamicXMLResult>
    </DragMetDynamicXMLResponse>
  </soap:Body>
</soap:Envelope>
```

## 3. CreditOrgInfo

[Сервис Банка России](https://www.cbr.ru/development/WSCO/) принимает SOAP-запросы по адресу `https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx`. Для каждой операции отправляем `POST` с именем метода в заголовке `SOAPAction` и теле XML.

Разделы 3.1–3.3 показывают, как проверили состав [фиксированной выборки](domain.md#82-как-сопоставляем-банки-приложения-со-справочником). Для проверки одной организации используем `intCode`, для получения отчётов — регистрационный номер `RN`.

Для загрузки квартала по 30 банкам нужны 30 запросов `GetF806Xml` и по одному архиву форм 102 и 123. Для расчёта квартальной прибыли может потребоваться предыдущий отчёт с начала года. В разделах 3.4 и 3.5 показано, как сверить отдельный банк через SOAP.

### 3.1. Список кредитных организаций — `EnumBIC_XML`

[EnumBIC_XML](https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx?op=EnumBIC_XML) возвращает справочник кредитных организаций без филиалов. Параметров нет. В теле запроса достаточно пустого элемента `EnumBIC_XML`.

Внутри `EnumBIC_XMLResult → EnumBIC` пришло 634 записи. У записи и у поля с банковским идентификационным кодом одинаковое имя `BIC`. Чтобы получить список организаций, выбираем `EnumBIC/BIC`. Чтобы прочитать БИК конкретной организации, берём вложенное поле `BIC`.

| Поле | Содержание | Пример для Сбербанка |
| --- | --- | --- |
| `NM` | Название организации | ПАО Сбербанк |
| `BIC` | Банковский идентификационный код. Храним как строку, чтобы сохранить начальный ноль | `044525225` |
| `RN` | Регистрационный номер кредитной организации | `1481` |
| `intCode` | Внутренний код организации в справочнике ЦБ. По нему можно запросить сведения об организации | `1315037838265` |
| `RC` | Дата регистрации из справочника | `2002-08-16T00:00:00+04:00` |
| `cregnr` | Во всех записях этого ответа совпадает с `RN` | `1481` |
| `RB` | Во всех записях этого ответа совпадает с `intCode` | `1315037838265` |

В этом ответе БИК, регистрационные номера и внутренние коды уникальны. Полей с типом организации и статусом лицензии нет. Ограничения справочника и соответствие названий банкам приложения описаны в [разделе 8 предметной области](domain.md#8-банки).

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <EnumBIC_XML xmlns="http://web.cbr.ru/" />
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/EnumBIC_XML"' `
  --data-binary '@-'
```

**Фрагмент ответа** — `200 OK`

Две записи из 634. Внутренние коды этих организаций используем в разделах 3.2 и 3.3.

```xml
<EnumBIC xmlns="">
  <BIC>
    <BIC>040173749</BIC>
    <RC>2002-11-28T00:00:00+03:00</RC>
    <NM>ООО "КБ "Тальменка-банк"</NM>
    <RB>1315037837649</RB>
    <cregnr>826</cregnr>
    <intCode>1315037837649</intCode>
    <RN>826</RN>
  </BIC>
  <BIC>
    <BIC>044525225</BIC>
    <RC>2002-08-16T00:00:00+04:00</RC>
    <NM>ПАО Сбербанк</NM>
    <RB>1315037838265</RB>
    <cregnr>1481</cregnr>
    <intCode>1315037838265</intCode>
    <RN>1481</RN>
  </BIC>
</EnumBIC>
```

### 3.2. Сведения об одной кредитной организации — `CreditInfoByIntCodeXML`

[CreditInfoByIntCodeXML](https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx?op=CreditInfoByIntCodeXML) принимает один параметр `InternalCode`. В него передаём значение `intCode` из раздела 3.1. Например, у Сбербанка регистрационный номер `1481`, а для запроса нужен внутренний код `1315037838265`.

Внутри `CreditInfoByIntCodeXMLResult → CreditOrgInfo` находятся карточка организации `CO` и отдельные элементы `LIC` со сведениями о лицензиях. У Сбербанка два элемента `LIC`, у Тальменка-банка они отсутствуют.

**Основные поля карточки**

| Поля в `CO` | Содержание |
| --- | --- |
| `RegNumber`, `BIC` | Регистрационный номер и БИК. Соответствуют `RN` и `BIC` из справочника |
| `OrgName`, `OrgFullName` | Краткое и полное названия организации |
| `DateKGRRegistration` | Дата внесения в Книгу государственной регистрации кредитных организаций |
| `MainRegNumber`, `MainDateReg` | ОГРН и дата его присвоения |
| `UstavAdr`, `FactAdr`, `phones` | Адрес из устава, фактический адрес и телефоны. В ответе Тальменка-банка поля `phones` нет |
| `UstMoney` | Уставный капитал в рублях |
| `OrgStatus` | Текстовый статус организации |
| `cistate` | Числовой код состояния. В этих ответах встречаются значения `1` и `2` |
| `licwithdnum`, `licwithddate` | Номер приказа и дата отзыва лицензии. В ответе Сбербанка этих полей нет |

В каждом `LIC` есть код `LCode`, описание `LT` и дата `LDate`. Для получения всех лицензий читаем каждый элемент `LIC` на одном уровне с `CO`.

#### 3.2.1. Сбербанк

Для `InternalCode=1315037838265` получаем `RegNumber=1481` и `OrgStatus=норм.`. В двух записях `LIC` указаны лицензия на привлечение во вклады и размещение драгоценных металлов и генеральная лицензия.

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <CreditInfoByIntCodeXML xmlns="http://web.cbr.ru/">
      <InternalCode>1315037838265</InternalCode>
    </CreditInfoByIntCodeXML>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/CreditInfoByIntCodeXML"' `
  --data-binary '@-'
```

**Ответ** — `200 OK`

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap:Body>
    <CreditInfoByIntCodeXMLResponse xmlns="http://web.cbr.ru/">
      <CreditInfoByIntCodeXMLResult>
        <CreditOrgInfo xmlns="">
          <CO>
            <RegNumber>1481</RegNumber>
            <BIC>044525225</BIC>
            <OrgName>ПАО Сбербанк</OrgName>
            <OrgFullName>Публичное акционерное общество «Сбербанк России»</OrgFullName>
            <phones>+ 7 495 500-55-50, 900 (для мобильных устройств)</phones>
            <DateKGRRegistration>1991-06-20T00:00:00+04:00</DateKGRRegistration>
            <MainRegNumber>1027700132195</MainRegNumber>
            <MainDateReg>2002-08-16T00:00:00+04:00</MainDateReg>
            <UstavAdr>117312, ГОРОД МОСКВА, УЛ. ВАВИЛОВА, Д. 19</UstavAdr>
            <FactAdr>117997,  г. Москва, ул. Вавилова, д.19</FactAdr>
            <Director />
            <UstMoney>67760844000</UstMoney>
            <OrgStatus>норм.</OrgStatus>
            <cistate>1</cistate>
            <RegCode>16</RegCode>
            <encname>Sberbank of Russia, Sberbank</encname>
            <ruleactual>2025-07-25T00:00:00+03:00</ruleactual>
            <cregorg>0</cregorg>
            <cdmoney>2007-04-24T00:00:00+04:00</cdmoney>
            <qoffices>86</qoffices>
            <qofficesfor>0</qofficesfor>
            <qdopo>9510</qdopo>
            <qopc>0</qopc>
            <qreprrus>0</qreprrus>
            <qreprfor>1</qreprfor>
            <qreprcis>0</qreprcis>
            <cregnum15>1027700132195</cregnum15>
            <USS>1</USS>
            <ckko>0</ckko>
            <copo>0</copo>
            <cppko>456</cppko>
            <cobmp>0</cobmp>
            <csname>ПАО Сбербанк</csname>
            <IsLicensesFileExist>1</IsLicensesFileExist>
            <IsRBFileExist>0</IsRBFileExist>
          </CO>
          <LIC>
            <LCode>238</LCode>
            <LT>Лицензия на привлечение во вклады и размещение драгоценных металлов</LT>
            <LDate>2015-08-11T00:00:00+03:00</LDate>
          </LIC>
          <LIC>
            <LCode>241</LCode>
            <LT>Генеральная лицензия</LT>
            <LDate>2015-08-11T00:00:00+03:00</LDate>
          </LIC>
        </CreditOrgInfo>
      </CreditInfoByIntCodeXMLResult>
    </CreditInfoByIntCodeXMLResponse>
  </soap:Body>
</soap:Envelope>
```

#### 3.2.2. Тальменка-банк

Для `InternalCode=1315037837649` получаем `RegNumber=826` и `OrgStatus=лицензия отозвана`. Внутри `CO` указаны номер приказа `ОД-106` и дата отзыва лицензии.

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <CreditInfoByIntCodeXML xmlns="http://web.cbr.ru/">
      <InternalCode>1315037837649</InternalCode>
    </CreditInfoByIntCodeXML>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/CreditInfoByIntCodeXML"' `
  --data-binary '@-'
```

**Ответ** — `200 OK`

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap:Body>
    <CreditInfoByIntCodeXMLResponse xmlns="http://web.cbr.ru/">
      <CreditInfoByIntCodeXMLResult>
        <CreditOrgInfo xmlns="">
          <CO>
            <RegNumber>826</RegNumber>
            <BIC>040173749</BIC>
            <OrgName>ООО "КБ "Тальменка-банк"</OrgName>
            <OrgFullName>ОБЩЕСТВО С ОГРАНИЧЕННОЙ ОТВЕТСТВЕННОСТЬЮ "КОММЕРЧЕСКИЙ БАНК "Тальменка-банк"</OrgFullName>
            <DateKGRRegistration>1990-11-16T00:00:00+03:00</DateKGRRegistration>
            <MainRegNumber>1022200529537</MainRegNumber>
            <MainDateReg>2002-11-28T00:00:00+03:00</MainDateReg>
            <UstavAdr>656037, АЛТАЙСКИЙ КРАЙ, Г. БАРНАУЛ, ПР. ЛЕНИНА, 156-А</UstavAdr>
            <FactAdr>656037, Алтайский край, г.Барнаул, пр.Ленина, 156-а</FactAdr>
            <Director />
            <UstMoney>131940000</UstMoney>
            <OrgStatus>лицензия отозвана</OrgStatus>
            <cistate>2</cistate>
            <RegCode>55</RegCode>
            <encname>COMMERCIAL BANK "Talmenka-bank" (LIMITED LIABILITY COMPANY)   CB "Talmenka-bank" LLC</encname>
            <ruleactual>2015-01-16T00:00:00+03:00</ruleactual>
            <cregorg>0</cregorg>
            <cdmoney>2011-11-10T00:00:00+04:00</cdmoney>
            <licwithdnum>ОД-106</licwithdnum>
            <licwithddate>2017-01-23T00:00:00+03:00</licwithddate>
            <qoffices>0</qoffices>
            <qofficesfor>0</qofficesfor>
            <qdopo>0</qdopo>
            <qopc>0</qopc>
            <qreprrus>0</qreprrus>
            <qreprfor>0</qreprfor>
            <qreprcis>0</qreprcis>
            <cregnum15>1022200529537</cregnum15>
            <USS>1</USS>
            <ckko>0</ckko>
            <copo>0</copo>
            <cppko>0</cppko>
            <cobmp>0</cobmp>
            <csname>ООО "КБ "Тальменка-банк"</csname>
            <IsLicensesFileExist>0</IsLicensesFileExist>
            <IsRBFileExist>0</IsRBFileExist>
          </CO>
        </CreditOrgInfo>
      </CreditInfoByIntCodeXMLResult>
    </CreditInfoByIntCodeXMLResponse>
  </soap:Body>
</soap:Envelope>
```

### 3.3. Сведения о нескольких организациях — `CreditInfoByIntCodeExXML`

[Пакетный метод](https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx?op=CreditInfoByIntCodeExXML) принимает до 100 внутренних кодов за запрос. Внутри `InternalCodes` каждый код из `EnumBIC_XML` передаём отдельным элементом `double`.

В ответе внутри `CreditOrgInfo` для каждой организации есть элемент `CO`. В нём читаем `IntCode`, `cistate` и `OrgStatus`. Элементы `LIC` связываем с `CO` по `IntCode`. Порядок карточек может отличаться от порядка запроса. Для подсчёта организаций учитываем только `CO`, поскольку у одной организации бывает несколько лицензий.

В примере запрашиваем Сбербанк и Тальменка-банк. Для [проверки статусов всех 634 организаций](domain.md#84-статусы-кредитных-организаций) разбили справочник на шесть пакетов по 100 кодов и один пакет из 34 кодов.

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <CreditInfoByIntCodeExXML xmlns="http://web.cbr.ru/">
      <InternalCodes>
        <double>1315037838265</double>
        <double>1315037837649</double>
      </InternalCodes>
    </CreditInfoByIntCodeExXML>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/CreditInfoByIntCodeExXML"' `
  --data-binary '@-'
```

**Фрагменты пакетных ответов** — `200 OK`

Из двух карточек оставлены идентификаторы, названия и статусы.

```xml
<CreditOrgInfo xmlns="">
  <CO>
    <IntCode>1315037837649</IntCode>
    <RegNumber>826</RegNumber>
    <OrgName>ООО "КБ "Тальменка-банк"</OrgName>
    <OrgStatus>лицензия отозвана</OrgStatus>
    <cistate>2</cistate>
  </CO>
  <CO>
    <IntCode>1315037838265</IntCode>
    <RegNumber>1481</RegNumber>
    <OrgName>ПАО Сбербанк</OrgName>
    <OrgStatus>норм.</OrgStatus>
    <cistate>1</cistate>
  </CO>
</CreditOrgInfo>
```

### 3.4. Собственные средства (капитал) — `Data123FormFullXML`

[Метод формы 123](https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx?op=Data123FormFullXML) возвращает расчёт капитала одного банка на отчётную дату. Для запросов отчётности нужен регистрационный номер `RN` из раздела 3.1. Например, у Сбербанка это `1481`.

| Параметр | Значение в примере |
| --- | --- |
| `CredorgNumber` | `1481` |
| `OnDate` | `2026-07-01T00:00:00` |

В `F123DATA` проверяем атрибут `OnDate`, затем ищем элемент `F123`, где `CODE` равен строке `000`. В `NAME` указано название итога, в `VALUE` — сумма в тыс. ₽. В этом ответе атрибут даты имеет вид `20260701`. Связь с банком сохраняем по номеру из запроса.

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Data123FormFullXML xmlns="http://web.cbr.ru/">
      <CredorgNumber>1481</CredorgNumber>
      <OnDate>2026-07-01T00:00:00</OnDate>
    </Data123FormFullXML>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/Data123FormFullXML"' `
  --data-binary '@-'
```

**Фрагмент ответа** — `200 OK`

Итоговая строка капитала Сбербанка в тыс. ₽.

```xml
<F123DATA OnDate="20260701">
  <F123>
    <CODE>000</CODE>
    <NAME>Собственные средства (капитал), итого, в том числе:</NAME>
    <VALUE>8724873076</VALUE>
  </F123>
</F123DATA>
```

### 3.5. Отчёт о финансовых результатах — `Data102FXML`

[Метод формы 102](https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx?op=Data102FXML) возвращает строки отчёта одного банка. В этом методе имя параметра даты пишется строчными буквами.

| Параметр | Значение в примере |
| --- | --- |
| `CredorgNumber` | `1481` |
| `dt` | `2026-07-01T00:00:00` |

В `F102FNew` сверяем атрибуты `regnum` и `dt`. У строк `F102` читаем код `symbol`, название `symname` и сумму `tp3` в тыс. ₽. Для результата после налогообложения нужны строки `61101` (прибыль) и `61102` (убыток). Встречаются строки без `tp3`. Это нужно отличать от явного нуля.

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Data102FXML xmlns="http://web.cbr.ru/">
      <CredorgNumber>1481</CredorgNumber>
      <dt>2026-07-01T00:00:00</dt>
    </Data102FXML>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/Data102FXML"' `
  --data-binary '@-'
```

**Фрагмент ответа** — `200 OK`

Прибыль и убыток Сбербанка за первое полугодие в тыс. ₽.

```xml
<F102FNew regnum="1481" dt="2026-07-01">
  <F102>
    <symbol>61101</symbol>
    <tp3>995264348</tp3>
    <symsort>89</symsort>
    <symtype>10</symtype>
    <symname>Прибыль после налогообложения (символ 01000 минус символ 03000 либо символ 01000 плюс символ 04000 либо символ 04000 минус символ 02000)</symname>
  </F102>
  <F102>
    <symbol>61102</symbol>
    <tp3>0</tp3>
    <symsort>90</symsort>
    <symtype>10</symtype>
    <symname>Убыток после налогообложения (символ 02000 минус символ 04000 либо символ 02000 плюс символ 03000 либо символ 03000 минус символ 01000)</symname>
  </F102>
</F102FNew>
```

### 3.6. Бухгалтерский баланс — `GetF806Xml`

[GetF806Xml](https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx?op=GetF806Xml) возвращает форму 806 одного банка за одну отчётную дату. Для 30 банков нужно 30 SOAP-запросов на квартал.

| Параметр | Назначение | Значение в примере |
| --- | --- | --- |
| `CredorgNumber` | Регистрационный номер банка | `1481` |
| `dateTime` | Первое число месяца после окончания квартала | `2026-07-01T00:00:00` |

В `Docs` сверяем атрибут `OnDate`. Внутри `f806` выбираем `row` с атрибутами `NUM_STR="14"` и `LABEL="Всего активов"`. Значение за отчётный период в тыс. ₽ находится в атрибуте `KOL3`. В `KOL4` указано значение за предыдущий год. Если `KOL3` отсутствует, оставляем пропуск. Номер банка сохраняем из запроса.

**Запрос**

```powershell
$body = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <GetF806Xml xmlns="http://web.cbr.ru/">
      <CredorgNumber>1481</CredorgNumber>
      <dateTime>2026-07-01T00:00:00</dateTime>
    </GetF806Xml>
  </soap:Body>
</soap:Envelope>
'@

$body | curl.exe -fsS 'https://www.cbr.ru/CreditInfoWebServ/CreditOrgInfo.asmx' `
  -H 'Content-Type: text/xml; charset=utf-8' `
  -H 'SOAPAction: "http://web.cbr.ru/GetF806Xml"' `
  --data-binary '@-'
```

**Фрагмент ответа** — `200 OK`

Строка баланса Сбербанка с итогом активов в тыс. ₽.

```xml
<Docs OnDate="01.07.2026 0:00:00">
  <f806>
    <row NUM_STR="14" LABEL="Всего активов" KOL3="65118630214.000" KOL4="65210686723.000" sort="19.000" />
  </f806>
</Docs>
```

### 3.7. Архивы форм 102 и 123

`GET /vfs/credit/forms/{форма}-{дата}.rar`

Для всех 30 банков капитал и финансовый результат можно получить из [архивов ЦБ](https://www.cbr.ru/banking_sector/otchetnost-kreditnykh-organizaciy/). Один архив содержит одну форму сразу по многим организациям. Дату отчёта указываем в формате `YYYYMMDD`. Для активов используем `GetF806Xml` из раздела 3.6.

Для [общих 12 кварталов](domain.md#87-общий-период-для-30-банков) нужны 12 архивов формы 123 и 13 архивов формы 102. Дополнительный отчёт за полугодие 2023 года нужен для расчёта прибыли за III квартал. Он не добавляет квартал в интерфейс.

**Запросы для II квартала 2026 года**

```powershell
curl.exe -fsSLO 'https://www.cbr.ru/vfs/credit/forms/123-20260701.rar'
curl.exe -fsSLO 'https://www.cbr.ru/vfs/credit/forms/102-20260701.rar'
curl.exe -fsSLO 'https://www.cbr.ru/vfs/credit/forms/102-20260401.rar'
```

**Фрагменты таблиц DBF после распаковки**

Выбираем строки Сбербанка по `REGN=1481`. Суммы приведены в тыс. ₽.

| Архив | Поле кода | Код строки | Поле суммы | Сумма |
| --- | --- | --- | --- | ---: |
| `123-20260701.rar` | `C1` | `000` | `C3` | 8 724 873 076 |
| `102-20260701.rar` | `CODE` | `61101` | `SIM_ITOGO` | 995 264 348 |
| `102-20260701.rar` | `CODE` | `61102` | `SIM_ITOGO` | 0 |
| `102-20260401.rar` | `CODE` | `61101` | `SIM_ITOGO` | 490 990 611 |
| `102-20260401.rar` | `CODE` | `61102` | `SIM_ITOGO` | 0 |
