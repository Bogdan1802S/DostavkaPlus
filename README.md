# ДоставкаПлюс

В папке DostavkaPlus находятся два самостоятельных Git-проекта. [DostavkaPlusBackend](DostavkaPlusBackend/README.md) обслуживает API и хранит SQLite. [DostavkaPlusFrontend](DostavkaPlusFrontend/README.md) запускает интерфейс React через Vite.

## Как запустить на Windows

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

Оплата тестовая. Данные сохраняются в DostavkaPlusBackend/delivery.db.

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
