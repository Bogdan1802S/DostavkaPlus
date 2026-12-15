import { useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { MapPin } from "lucide-react";
import { interval, date, money } from "../api";
import { useOrder } from "../useOrder";
import { Badge, Tel } from "./OrderTracking";

function Actions({ o, detail }) {
  const { busy, run } = useOutletContext();
  const [fallback, setFallback] = useState(false);
  const address = encodeURIComponent(o.address);
  function route() {
    if (!navigator.geolocation) return setFallback(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        window.location.assign(
          "https://yandex.ru/maps/?rtext=" +
            coords.latitude +
            "," +
            coords.longitude +
            "~" +
            address +
            "&rtt=auto",
        );
      },
      () => setFallback(true),
      { timeout: 8000 },
    );
  }
  const start = o.status === "Собирается";
  return o.delivered ? (
    <strong className="success">
      Доставка завершена · {date(o.delivered)} {o.delivered.slice(11)}
    </strong>
  ) : (
    <div className={detail ? "stack" : "actions"}>
      {fallback ? (
        <a
          target="_blank"
          rel="noreferrer"
          href={"https://yandex.ru/maps/?text=" + address}
        >
          Геолокация недоступна. Открыть адрес на карте
        </a>
      ) : (
        <button className="outline" onClick={route}>
          <MapPin />
          {detail ? "Построить маршрут" : "Маршрут"}
        </button>
      )}
      <button
        disabled={busy}
        onClick={() =>
          run("/orders/" + o.id, { action: start ? "start" : "finish" })
        }
      >
        {start ? "Начать доставку" : "Подтвердить вручение"}
      </button>
    </div>
  );
}

function Details({ o }) {
  return (
    <>
      <strong>{o.address}</strong>
      <div>
        {date(o.day)} · {interval(o.hour)} МСК
      </div>
      <div>
        {o.customer} · <Tel phone={o.phone} />
      </div>
      <div className="success">Оплачено онлайн · {money(o.summary.total)}</div>
    </>
  );
}
export default function CourierOrders() {
  const { orders } = useOutletContext();
  const { orderId } = useParams();
  const o = useOrder();
  if (orderId)
    return !o ? (
      <p>Доставка не найдена</p>
    ) : (
      <div className="stack">
        <Link to="/courier-orders">← Мои доставки</Link>
        <div className="row">
          <h1>Доставка №{o.id}</h1>
          <Badge o={o} />
        </div>
        <div className="split">
          <section className="card stack">
            <h2>Информация о доставке</h2>
            <Details o={o} />
            <div>Комментарий · {o.comment || "Нет"}</div>
          </section>
          <section className="card stack">
            <h2>Действия</h2>
            <Actions key={o.id} o={o} detail />
          </section>
        </div>
      </div>
    );
  return (
    <>
      <h1>Мои доставки</h1>
      <div className="stack">
        {!orders.length && <p>Нет назначенных доставок</p>}
        {orders.map((order) => (
          <article key={order.id} className="card stack">
            <div className="row">
              <h2>
                <Link to={"/courier-orders/" + order.id}>
                  Заказ №{order.id} →
                </Link>
              </h2>
              <Badge o={order} />
            </div>
            <Details o={order} />
            <Actions o={order} />
          </article>
        ))}
      </div>
    </>
  );
}
