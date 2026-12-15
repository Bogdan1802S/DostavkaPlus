import { useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { Minus, Plus, X } from "lucide-react";
import { money, count } from "../api";

export function Summary({ bill, brief, children }) {
  return (
    <section className="card stack">
      <h2>{brief ? "Ваш заказ" : "Состав заказа"}</h2>
      {brief ? (
        <div className="row">
          Товары ({count(bill)})<span>{money(bill.subtotal)}</span>
        </div>
      ) : (
        bill.items.map((i) => (
          <div key={i.id} className="row">
            {i.name} × {i.quantity}
            <span>{money(i.price * i.quantity)}</span>
          </div>
        ))
      )}
      {!!bill.discount && (
        <div className="row success">
          Скидка {bill.promo}
          <span>−{money(bill.discount)}</span>
        </div>
      )}
      <div className="row">
        Доставка<span>{money(bill.fee)}</span>
      </div>
      <strong className="row total">
        Итого<span>{money(bill.total)}</span>
      </strong>
      {children}
    </section>
  );
}
export default function Cart() {
  const { cart, busy, run, setToast } = useOutletContext();
  const [code, setCode] = useState(cart.promo);
  const navigate = useNavigate();
  const empty = !count(cart);
  return (
    <>
      <h1>Корзина</h1>
      <div className="split">
        <section className="stack">
          {empty && <p>Корзина пуста</p>}
          {cart.items.map((i) => {
            const change = (quantity) =>
              run("/cart", { product: i.id, quantity });
            return (
              <article className="card line" key={i.id}>
                <img src={"/" + i.id + ".jpg"} alt="" />
                <div>
                  <strong>{i.name}</strong>
                  <small>
                    {money(i.price)} / {i.unit}
                  </small>
                </div>
                <div className="step">
                  <button
                    className="plain"
                    aria-label={"Уменьшить " + i.name}
                    disabled={busy || i.quantity === 1}
                    onClick={() => change(i.quantity - 1)}
                  >
                    <Minus />
                  </button>
                  {i.quantity}
                  <button
                    className="plain"
                    aria-label={"Увеличить " + i.name}
                    disabled={busy || count(cart) >= 99}
                    onClick={() => change(i.quantity + 1)}
                  >
                    <Plus />
                  </button>
                </div>
                <strong>{money(i.quantity * i.price)}</strong>
                <button
                  className="plain"
                  aria-label={"Удалить " + i.name}
                  disabled={busy}
                  onClick={() =>
                    run("/cart/" + i.id, null, () =>
                      setToast("Товар удалён из корзины"),
                    )
                  }
                >
                  <X />
                </button>
              </article>
            );
          })}
          <Link to="/">← Продолжить покупки</Link>
        </section>
        <Summary brief bill={cart}>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              run("/promo", { code: code.trim() }, () =>
                setToast(code ? "Промокод применён" : "Скидка снята"),
              );
            }}
          >
            <input
              aria-label="Промокод"
              placeholder="Промокод"
              maxLength={12}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button className="outline promo-submit" disabled={busy || empty}>
              OK
            </button>
          </form>
          <button
            disabled={busy || empty}
            onClick={() => navigate("/checkout")}
          >
            Оформить заказ
          </button>
        </Summary>
      </div>
    </>
  );
}
