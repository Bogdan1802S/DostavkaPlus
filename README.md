# ДоставкаПлюс

Фронтенд и бэкенд находятся в одном Git-репозитории. [DostavkaPlusBackend](DostavkaPlusBackend/README.md) обслуживает API и хранит SQLite. [DostavkaPlusFrontend](DostavkaPlusFrontend/README.md) запускает интерфейс React через Vite.

## Стек технологий

| Компонент | Технологии |
|---|---|
| Frontend | JavaScript, React 19, React Router 7, CSS, Lucide React |
| Сборка интерфейса | Node.js 24, npm, Vite 8 |
| Backend | Python 3.14 в Docker, FastAPI, Uvicorn, Pydantic |
| Хранение данных | SQLAlchemy, SQLite по умолчанию, PostgreSQL через Psycopg |
| Отчёты | openpyxl для Excel, ReportLab для PDF |
| Тестирование | pytest, HTTPX, Playwright |

## Запуск через Docker

Установите и запустите Docker Desktop с Linux-контейнерами или Docker Engine с плагином Compose. Локально устанавливать Python и Node.js не нужно.

В корне репозитория, где лежит `compose.yaml`, выполните команду

```sh
docker compose up -d --build
```

После запуска откройте [ДоставкаПлюс](http://127.0.0.1:8000) или [Swagger UI](http://127.0.0.1:8000/docs). Для входа используйте [учебные аккаунты](#учебные-аккаунты). Интерфейс и API работают в одном контейнере. После изменений в коде повторите команду запуска.

| Действие | Команда |
|---|---|
| Проверить состояние | `docker compose ps` |
| Смотреть логи | `docker compose logs -f app` |
| Остановить и удалить контейнер, сохранив данные | `docker compose down` |

При первом запуске приложение создаёт отдельную базу SQLite в томе `delivery-data` по пути `/data/delivery.db`. Локальная база из папки бэкенда в образ не копируется. Команда `docker compose down -v` **удалит том со всеми заказами**.

## Как запустить на Windows без Docker

Откройте два терминала PowerShell. Команды можно выполнять из любой папки. На этом компьютере зависимости уже установлены.

### 1. Бэкенд в первом терминале

```powershell
Set-Location "$HOME\Desktop\DostavkaPlus\DostavkaPlusBackend"
.\.venv\Scripts\python.exe run.py
```

Дождитесь сообщения о запуске Uvicorn. Проверить сервер можно на странице [Swagger UI](http://127.0.0.1:8000/docs). Оставьте терминал открытым.

### 2. Фронтенд во втором терминале

```powershell
Set-Location "$HOME\Desktop\DostavkaPlus\DostavkaPlusFrontend"
npm.cmd run dev
```

Откройте [http://localhost:5173](http://localhost:5173). Запросы к /api идут через Vite на http://127.0.0.1:8000. Чтобы остановить оба процесса, нажмите Ctrl+C в каждом терминале.

## Учебные аккаунты

Общий пароль — `Delivery1`. Для одновременной работы трёх ролей используйте разные профили браузера.

| Роль | Email |
|---|---|
| Клиент | client@test.ru |
| Второй клиент | client2@test.ru |
| Оператор | operator@test.ru |
| Курьеры | courier@test.ru и courier2@test.ru |

Оплата тестовая. При запуске без Docker данные по умолчанию сохраняются в `DostavkaPlusBackend/delivery.db`.

## Первая установка на другом компьютере

Используйте Python 3.14 и Node.js 24 с npm. Если папка лежит на рабочем столе, выполните в PowerShell

```powershell
Set-Location "$HOME\Desktop\DostavkaPlus\DostavkaPlusBackend"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Set-Location "$HOME\Desktop\DostavkaPlus\DostavkaPlusFrontend"
npm.cmd ci
```

Затем запустите оба проекта по инструкции выше. При переносе на другой компьютер создайте .venv заново. Для сохранения заказов перенесите delivery.db при остановленном сервере.
