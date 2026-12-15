import { useState } from "react";
import {
  Link,
  useNavigate,
  useOutletContext,
  useLocation,
} from "react-router-dom";
import { Badge, Steps, Courier } from "./OrderTracking";
import { money, date } from "../api";

function Unpaid({ o }) {
  const { run, busy } = useOutletContext();
  const navigate = useNavigate();
  const unknown = o.payment === "unknown";
  return (
    <div className="row">
      <strong>
        {unknown
          ? "Сервис недоступен. Результат неизвестен"
          : o.payment === "failed"
            ? "Оплата отклонена. Корзина сохранена"
            : "Ожидает оплаты"}
      </strong>
      {o.payment === "pending" ? (
        <Link className="btn" to={"/payment/" + o.id}>
          Продолжить оплату
        </Link>
      ) : (
        <button
          disabled={busy}
          onClick={() =>
            run(
              "/payment/" + o.id,
              { operation: o.operation, result: unknown ? "verify" : "retry" },
              (state) => {
                if (state === "pending") navigate("/payment/" + o.id);
              },
            )
          }
        >
          {unknown ? "Проверить платёж" : "Повторить оплату"}
        </button>
      )}
    </div>
  );
}
export default function ClientOrders() {
  const { orders } = useOutletContext();
  const { state } = useLocation();
  const [finished, setFinished] = useState(false);
  const shown = orders.filter((o) => !!o.delivered === finished);
  return (
    <>
      <h1>Мои заказы</h1>
      <div className="switch">
        {["Активные", "Завершённые"].map((s, i) => (
          <button
            key={s}
            aria-pressed={finished === !!i}
            onClick={() => setFinished(!!i)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="stack">
        {!shown.length && <p>Заказов пока нет</p>}
        {shown.map((o) => (
          <article key={o.id} className="card stack">
            <div className="row">
              <h2>
                Заказ №{o.id} от {date(o.created)}
              </h2>
              {o.status && <Badge o={o} />}
            </div>
            {o.status ? (
              <>
                {state?.id === o.id && (
                  <strong className="success">Оплата подтверждена</strong>
                )}
                <Steps o={o} />
                <Courier o={o} />
              </>
            ) : (
              <Unpaid o={o} />
            )}
            <div className="row">
              Сумма · {money(o.summary.total)}
              {o.status ? (
                <Link to={"/track/" + o.id}>Отследить заказ →</Link>
              ) : (
                <Link to="/cart">В корзину</Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
