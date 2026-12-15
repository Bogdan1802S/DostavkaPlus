import { useNavigate, useOutletContext, Link } from "react-router-dom";
import { useOrder } from "../useOrder";
import { money } from "../api";
export default function Payment() {
  const { busy, run } = useOutletContext();
  const o = useOrder();
  const navigate = useNavigate();
  if (o?.payment !== "pending")
    return <Link to="/client-orders">К моим заказам</Link>;
  function pay(result) {
    run("/payment/" + o.id, { result, operation: o.operation }, () =>
      navigate("/client-orders", { replace: true, state: { id: o.id } }),
    );
  }
  return (
    <section className="card auth stack">
      <h1>Тестовая оплата</h1>
      <h2>
        Заказ №{o.id} · {money(o.summary.total)}
      </h2>
      <p>Выберите ответ платёжного сервиса. Деньги не списываются.</p>
      <button disabled={busy} onClick={() => pay("paid")}>
        Успешная оплата
      </button>
      <button className="outline" disabled={busy} onClick={() => pay("failed")}>
        Отказ в оплате
      </button>
      <button className="plain" disabled={busy} onClick={() => pay("unknown")}>
        Сервис недоступен
      </button>
    </section>
  );
}
