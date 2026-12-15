import { Link } from "react-router-dom";
import { useOrder } from "../useOrder";
import { Check } from "lucide-react";
import { Summary } from "./Cart";
import { states, date, interval } from "../api";

export function Badge({ o }) {
  return (
    <span className={"badge s" + states.indexOf(o.status)}>{o.status}</span>
  );
}
export function Tel({ phone }) {
  return <a href={"tel:" + phone.replace(/[^+0-9]/g, "")}>{phone}</a>;
}
export function Courier({ o }) {
  return (
    o.courier && (
      <div>
        Курьер · {o.courier.name} <Tel phone={o.courier.phone} />
      </div>
    )
  );
}
export function Steps({ o }) {
  const step = states.indexOf(o.status);
  return (
    <ol className="steps">
      {states.map((s, i) => (
        <li
          className={i <= step ? "done" : ""}
          aria-current={i === step ? "step" : undefined}
          key={s}
        >
          <b>{i < step && <Check />}</b>
          {s}
        </li>
      ))}
    </ol>
  );
}
export default function OrderTracking() {
  const o = useOrder();
  if (!o?.status) return <p>Заказ недоступен</p>;
  return (
    <div className="stack">
      <Link to="/client-orders">← Мои заказы</Link>
      <h1>Отслеживание заказа №{o.id}</h1>
      <section className="card">
        <div className="row">
          <h2>Статус заказа</h2>
          <Badge o={o} />
        </div>
        <Steps o={o} />
      </section>
      <div className="split">
        <section className="card stack">
          <h2>Данные доставки</h2>
          <div>{o.address}</div>
          <div>
            {date(o.day)}, {interval(o.hour)} МСК
          </div>
          <Courier o={o} />
          {o.delivered && (
            <div>
              Вручён {date(o.delivered)} в {o.delivered.slice(11)}
            </div>
          )}
        </section>
        <Summary bill={o.summary} />
      </div>
    </div>
  );
}
