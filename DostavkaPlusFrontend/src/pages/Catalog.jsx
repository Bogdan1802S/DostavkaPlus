import { Link, useLocation, useOutletContext } from "react-router-dom";
import { useState } from "react";
import { ShoppingBag } from "lucide-react";
import { money, count } from "../api";

export default function Catalog() {
  const { products, cart, role, run, busy, setToast } = useOutletContext();
  const { search } = useLocation();
  const query = (new URLSearchParams(search).get("search") || "")
    .trim()
    .slice(0, 50);
  const [filter, setFilter] = useState({ category: "Все товары", search });
  const category = filter.search === search ? filter.category : "Все товары";
  const shown = products.filter(
    (p) =>
      (category === "Все товары" || p.category === category) &&
      p.name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <h1>Каталог</h1>
      <div className="catalog">
        <aside className="categories">
          <h2>Категории</h2>
          {["Все товары", ...new Set(products.map((p) => p.category))].map(
            (c) => (
              <button
                key={c}
                aria-pressed={category === c}
                onClick={() => setFilter({ category: c, search })}
              >
                {c}
              </button>
            ),
          )}
        </aside>
        <section className="products">
          {!shown.length && <p>Ничего не найдено</p>}
          {shown.map((p) => {
            const q = cart?.items.find((i) => i.id === p.id)?.quantity || 0;
            return (
              <article className="card product" key={p.id}>
                <img src={"/" + p.id + ".jpg"} alt={p.name} />
                <h2>{p.name.slice(0, 30)}</h2>
                <div className="row">
                  <span>{p.unit}</span>
                  <strong>{money(p.price)}</strong>
                </div>
                {!p.stock ? (
                  <button disabled>Нет в наличии</button>
                ) : role !== "client" && role !== "guest" ? (
                  <span className="success">В наличии</span>
                ) : role === "guest" ? (
                  <Link className="btn" to="/login" title="Войдите для покупки">
                    <ShoppingBag />
                    Войти для покупки
                  </Link>
                ) : (
                  <button
                    disabled={busy || count(cart) >= 99}
                    onClick={() =>
                      run("/cart", { product: p.id, quantity: q + 1 }, () =>
                        setToast("Товар добавлен в корзину"),
                      )
                    }
                  >
                    <ShoppingBag />
                    {count(cart) >= 99 ? "Корзина полна" : "В корзину"}
                  </button>
                )}
              </article>
            );
          })}
        </section>
      </div>
    </>
  );
}
