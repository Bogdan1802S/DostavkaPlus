"""Run from the repository root after npm run build. Uses temporary SQLite."""

import os, subprocess, sys, tempfile, time
from pathlib import Path
from datetime import datetime, timedelta, timezone
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

FRONTEND = Path(
    os.environ.get(
        "FRONTEND_DIR", Path(__file__).resolve().parents[2] / "DostavkaPlusFrontend"
    )
).resolve()
ROOT = "http://127.0.0.1:5189"
DAY = str(datetime.now(timezone(timedelta(hours=3))).date() + timedelta(days=1))


def check_width(p):
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), p.url


def login(p, name, password="Delivery1"):
    p.goto(ROOT + "/login")
    p.locator("[type=email]").fill(name + "@test.ru")
    p.locator("#password").fill(password)
    p.locator("form.auth").get_by_text("Войти", exact=True).click()


def run(browser, channel):
    errors = []

    def page():
        p = browser.new_page(viewport=dict(width=1280, height=900))
        p.set_default_timeout(8500)
        p.on("pageerror", lambda e: errors.append(str(e)))
        return p

    p = page()
    p.goto(ROOT)
    expect(p.locator(".product")).to_have_count(8)
    for w, n in [(1280, 3), (768, 2), (360, 1)]:
        p.set_viewport_size(dict(width=w, height=850))
        assert (
            len(
                p.locator(".products").evaluate(
                    'el=>getComputedStyle(el).gridTemplateColumns.split(" ")'
                )
            )
            == n
        )
        check_width(p)
        p.screenshot(path=FRONTEND / "node_modules" / f"catalog{w}.jpg")
    search = p.get_by_role("searchbox")
    for term, expected in [("молоко", 1), ("неттакоготовара", 0)]:
        search.fill(term)
        search.press("Enter")
        expect(p.locator(".product")).to_have_count(expected)
    expect(p.get_by_text("Ничего не найдено")).to_be_visible()
    login(p, "client")
    p.get_by_text("Корзина (7)").click()
    expect(p.get_by_text("527 ₽")).to_be_visible()
    p.get_by_label("Увеличить Яблоки").click()
    expect(p.get_by_text("656 ₽")).to_be_visible()
    p.get_by_text("Оформить заказ").click()
    expect(p.locator("textarea")).to_be_visible()
    for w in [360, 768, 1280]:
        p.set_viewport_size(dict(width=w, height=900))
        check_width(p)
    p.locator("summary").click()
    p.get_by_text("Выйти").click()
    p.wait_for_url("**/login")
    p.go_back()
    expect(p.locator("form.auth")).to_be_visible()
    p.goto(ROOT + "/register")
    p.get_by_placeholder("Анна").fill("Лена")
    p.locator("[type=tel]").fill("+79001234567")
    email = p.locator("[type=email]")
    email.fill("client@test.ru")
    p.locator("#password").fill("Delivery1")
    p.locator("[type=checkbox]").check()
    p.get_by_text("Создать аккаунт").click()
    expect(
        p.get_by_text("Пользователь с таким email уже зарегистрирован")
    ).to_be_visible()
    email.fill(channel + "@test.ru")
    p.get_by_text("Создать аккаунт").click()
    p.wait_for_url("**/login")
    login(p, channel)
    p.get_by_text("В корзину", exact=True).first.click()
    p.get_by_text("Корзина (1)").click()
    p.get_by_label("Удалить Яблоки").click()
    expect(p.get_by_text("Корзина пуста")).to_be_visible()
    p.get_by_text("Продолжить покупки", exact=False).click()
    p.get_by_text("В корзину", exact=True).first.click()
    p.get_by_text("Корзина (1)").click()
    p.get_by_text("Оформить заказ").click()
    p.get_by_placeholder("Город, улица, дом, квартира").fill("ул. Тестовая, 1")
    p.locator("[type=date]").fill(DAY)
    p.locator("select").select_option("18")
    p.get_by_text("Подтвердить заказ").click()
    p.get_by_text("Отказ в оплате").click()
    p.get_by_text("Повторить оплату").click()
    p.get_by_text("Успешная оплата").click()
    p.get_by_text("Отследить заказ", exact=False).click()
    oid = p.url.split("/")[-1]
    expect(p.get_by_text("279 ₽")).to_be_visible()
    op = page()
    login(op, "operator")
    row = op.locator("tbody tr").filter(has_text=oid).first
    expect(row.get_by_text("279 ₽")).to_be_visible()
    row.get_by_text("Проверить наличие").click()
    row.locator("select").select_option("4")
    row.get_by_text("Назначить курьера").click()
    expect(row.get_by_text("Собирается")).to_be_visible()
    row.get_by_text(oid, exact=True).click()
    expect(op.get_by_text("Обработка заказа")).to_be_visible()
    k = page()
    login(k, "courier")
    k.get_by_text("Заказ №" + oid, exact=False).click()
    expect(k.get_by_text("279 ₽", exact=False)).to_be_visible()
    k.get_by_text("Начать доставку").click()
    k.get_by_text("Подтвердить вручение").click()
    expect(k.locator(".badge")).to_have_text("Доставлен")
    for tab in [op, p]:
        tab.bring_to_front()
        expect(tab.locator(".badge")).to_have_text("Доставлен", timeout=10000)
    for tab in [k, op, p]:
        tab.set_viewport_size(dict(width=360, height=800))
        check_width(tab)
    assert not errors, errors
    print(channel, oid, "OK", flush=True)


def wait(url):
    for _ in range(80):
        try:
            with urlopen(url, timeout=1):
                return
        except OSError:
            time.sleep(0.25)
    raise RuntimeError(url)


with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    for channel in sys.argv[1:] or ["chrome", "msedge"]:
        env = {
            **os.environ,
            "DATABASE_URL": "sqlite:///" + str(Path(folder) / (channel + ".db")),
            "API_URL": "http://127.0.0.1:8189",
        }
        api = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "backend.main:app",
                "--port",
                "8189",
                "--log-level",
                "error",
            ],
            env=env,
        )
        ui = subprocess.Popen(
            [
                "node",
                "node_modules/vite/bin/vite.js",
                "preview",
                "--host",
                "127.0.0.1",
                "--port",
                "5189",
                "--strictPort",
            ],
            cwd=FRONTEND,
            env=env,
        )
        try:
            wait("http://127.0.0.1:8189/api/state")
            wait(ROOT + "/api/state")
            browser = pw.chromium.launch(channel=channel)
            run(browser, channel)
            browser.close()
        finally:
            ui.terminate()
            api.terminate()
            ui.wait()
            api.wait()
