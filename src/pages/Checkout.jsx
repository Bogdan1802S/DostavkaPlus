import { useState, useEffect } from "react";
import { useNavigate, useOutletContext, Link } from "react-router-dom";
import { Clock, CreditCard } from "lucide-react";
import { Phone } from "./Login";
import { Summary } from "./Cart";
import { RUSSIAN_PHONE_PATTERN } from "../utils/phone";
import { api, interval } from "../api";

export default function Checkout() {
  const { cart, user, orders, today, run, busy } = useOutletContext();
  const navigate = useNavigate();
  const [address, setAddress] = useState(
      orders.find((o) => o.payment === "paid")?.address || "",
    ),
    [phone, setPhone] = useState(user.phone),
    [comment, setComment] = useState(""),
    [day, setDay] = useState(today),
    [hour, setHour] = useState(""),
    [slots, setSlots] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const values = await api("/slots?day=" + day);
        if (active) setSlots(values);
      } catch {
        if (active) setSlots(false);
      }
    }
    if (day >= today) load();
    const timer = setInterval(() => {
      if (day >= today) load();
    }, 6000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [day, today]);
  const missing = [
    !address.trim() && "адрес",
    !RUSSIAN_PHONE_PATTERN.test(phone) && "телефон",
    (!day || day < today) && "дату",
    !slots?.includes?.(+hour) && "интервал",
  ].filter(Boolean);
  if (!cart.items.length)
    return <Link to="/">Корзина пуста. Вернуться в каталог</Link>;
  return (
    <>
      <h1>Оформление заказа</h1>
      <form
        className="split"
        onSubmit={(e) => {
          e.preventDefault();
          if (!missing.length)
            run(
              "/checkout",
              {
                address: address.trim(),
                phone,
                day,
                hour: +hour,
                comment,
                total: cart.total,
              },
              (id) => navigate("/payment/" + id),
              setError,
            );
        }}
      >
        <section className="card stack">
          <label>
            Адрес доставки
            <input
              placeholder="Город, улица, дом, квартира"
              required
              maxLength={100}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>
          <div className="pair">
            <Phone value={phone} onChange={setPhone} />
            <label>
              Дата
              <input
                type="date"
                required
                min={today}
                value={day}
                onChange={(e) => {
                  setSlots(null);
                  setDay(e.target.value);
                  setHour("");
                  setError("");
                }}
              />
            </label>
          </div>
          <div className="highlight">
            <h2>
              <Clock /> Время доставки
            </h2>
            <small>Московское время (UTC+3)</small>
            <select
              aria-label="Интервал доставки"
              value={hour}
              required
              onChange={(e) => {
                setHour(e.target.value);
                setError("");
              }}
            >
              <option value="">
                {slots === false
                  ? "Ошибка загрузки"
                  : day < today
                    ? "Укажите дату"
                    : !slots
                      ? "Загрузка…"
                      : slots.length
                        ? "Выберите интервал"
                        : "Нет свободных интервалов"}
              </option>
              {Array.from({ length: 12 }, (_, i) => 10 + i).map((h) => (
                <option key={h} disabled={!slots?.includes?.(h)} value={h}>
                  {interval(h)}
                  {slots && !slots.includes(h) ? " · недоступно" : ""}
                </option>
              ))}
            </select>
          </div>
          <label>
            Комментарий для курьера
            <textarea
              rows={4}
              maxLength={1000}
              placeholder="Необязательно"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <small>{comment.length}/1000</small>
          </label>
          <Link to="/cart">← Вернуться в корзину</Link>
        </section>
        <Summary bill={cart}>
          <div className="highlight">
            <h2>
              <CreditCard /> Способ оплаты
            </h2>
            <label className="inline">
              <input type="radio" checked readOnly />
              Картой онлайн
            </label>
          </div>
          {missing.length > 0 && <small>Укажите {missing.join(", ")}</small>}
          {error && <span role="alert">{error}</span>}
          <button disabled={busy || !!missing.length}>Подтвердить заказ</button>
        </Summary>
      </form>
    </>
  );
}
