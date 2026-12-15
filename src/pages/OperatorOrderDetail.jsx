import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { date, interval } from "../api";
import { useOrder } from "../useOrder";
import { Badge, Tel } from "./OrderTracking";
import { Summary } from "./Cart";

export function Assignment({ o, detail = false }) {
  const { run, busy, couriers, orders, setToast } = useOutletContext();
  const [id, setId] = useState("");
  const available = couriers.filter(
    (c) =>
      !orders.some(
        (x) =>
          x.courier?.id === c.id &&
          !x.delivered &&
          x.day === o.day &&
          x.hour === o.hour,
      ),
  );
  const selected = available.some((c) => String(c.id) === id) ? id : "";
  const checked = o.check === "В наличии";
  const picker = o.courier ? (
    o.courier.name
  ) : (
    <select
      aria-label={"Курьер заказа " + o.id}
      value={selected}
      onChange={(e) => setId(e.target.value)}
    >
      <option value="">Не назначен</option>
      {available.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
  const controls = o.courier ? (
    <Link to={"/operator-orders/" + o.id}>
      {detail ? "Курьер назначен" : "Подробнее"}
    </Link>
  ) : (
    <>
      <button
        className="outline"
        disabled={busy}
        onClick={() => run("/orders/" + o.id, { action: "check" })}
      >
        Проверить наличие
      </button>
      {o.check && (
        <strong className={checked ? "success" : "error"}>{o.check}</strong>
      )}
      <button
        disabled={busy || !selected || !checked}
        onClick={() =>
          run(
            "/orders/" + o.id,
            { action: "assign", courier: +selected },
            (result) =>
              setToast(result === "В наличии" ? "Курьер назначен" : result),
          )
        }
      >
        {detail ? "Сохранить изменения" : "Назначить курьера"}
      </button>
    </>
  );
  return detail ? (
    <>
      <div>Курьер</div>
      {picker}
      {!o.courier && controls}
    </>
  ) : (
    <>
      <td>{picker}</td>
      <td>
        <div className="actions">{controls}</div>
      </td>
    </>
  );
}

export default function OperatorOrderDetail() {
  const o = useOrder();
  if (!o) return <p>Заказ не найден</p>;
  return (
    <div className="stack">
      <Link to="/operator-orders">← Все заказы</Link>
      <div className="row">
        <h1>Заказ №{o.id}</h1>
        <Badge o={o} />
      </div>
      <div className="split">
        <section className="card stack">
          <h2>Сведения о заказе</h2>
          <div>
            {o.customer} · <Tel phone={o.phone} />
          </div>
          <div>{o.address}</div>
          <div>
            Создан {date(o.created)} в {o.created.slice(11)}
          </div>
          <div>
            Доставка {date(o.day)} · {interval(o.hour)} МСК
          </div>
          <Summary bill={o.summary} />
        </section>
        <section className="card stack">
          <h2>Обработка заказа</h2>
          <Assignment key={o.id} o={o} detail />
          <small>История · {o.history.map((x) => x.status).join(" → ")}</small>
        </section>
      </div>
    </div>
  );
}
