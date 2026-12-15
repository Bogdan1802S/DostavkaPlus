import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  Routes,
  Route,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { ShoppingBag, Search, ChevronDown, Truck } from "lucide-react";
import Catalog from "./pages/Catalog";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import ClientOrders from "./pages/ClientOrders";
import OrderTracking from "./pages/OrderTracking";
import Payment from "./pages/Payment";
import CourierOrders from "./pages/CourierOrders";
import OperatorOrders from "./pages/OperatorOrders";
import OperatorOrderDetail from "./pages/OperatorOrderDetail";
import { api, count, home } from "./api";

function Header({ role, user, cart, run, busy }) {
  const { search, pathname } = useLocation();
  const navigate = useNavigate();
  const staff = ["operator", "courier"].includes(role);
  const logout = () =>
    run("/logout", {}, () => navigate("/login", { replace: true }));
  return (
    <header>
      <div className="wrap bar">
        <Link className="brand" to="/">
          <b>Д</b>
          <span>
            ДоставкаПлюс<small>Продукты у вашей двери</small>
          </span>
        </Link>
        {staff && pathname !== "/" ? (
          <>
            <strong className="staff">
              <Truck /> Кабинет {role === "courier" ? "курьера" : "оператора"}
            </strong>
            <button className="plain" disabled={busy} onClick={logout}>
              Выйти
            </button>
          </>
        ) : (
          <>
            <form
              className="search"
              key={search + pathname}
              onSubmit={(e) => {
                e.preventDefault();
                navigate(
                  "/?search=" + encodeURIComponent(e.target.q.value.trim()),
                );
              }}
            >
              <input
                aria-label="Поиск товаров"
                name="q"
                type="search"
                placeholder="Поиск товаров…"
                maxLength={50}
                defaultValue={new URLSearchParams(search).get("search") || ""}
              />
              <button className="plain" aria-label="Найти">
                <Search />
              </button>
            </form>
            {staff ? (
              <Link className="btn" to={home(role)}>
                {role === "courier" ? "Мои доставки" : "Все заказы"}
              </Link>
            ) : role === "guest" ? (
              <Link className="btn" to="/login">
                Войти
              </Link>
            ) : (
              <nav>
                <Link to="/client-orders">Мои заказы</Link>
                <Link className="btn" to="/cart">
                  <ShoppingBag />
                  Корзина ({count(cart)})
                </Link>
                <details key={pathname}>
                  <summary>
                    Профиль <ChevronDown />
                  </summary>
                  <div className="card">
                    <strong>{user.name}</strong>
                    <p>{user.phone}</p>
                    <button disabled={busy} onClick={logout}>
                      Выйти
                    </button>
                  </div>
                </details>
              </nav>
            )}
          </>
        )}
      </div>
    </header>
  );
}

const pages = [
  ["/", Catalog, "guest client courier operator"],
  ["/login", Login, "guest"],
  ["/register", Register, "guest"],
  ["/cart", Cart, "client"],
  ["/checkout", Checkout, "client"],
  ["/client-orders", ClientOrders, "client"],
  ["/payment/:orderId", Payment, "client"],
  ["/track/:orderId", OrderTracking, "client"],
  ["/courier-orders", CourierOrders, "courier"],
  ["/courier-orders/:orderId", CourierOrders, "courier"],
  ["/operator-orders", OperatorOrders, "operator"],
  ["/operator-orders/:orderId", OperatorOrderDetail, "operator"],
];
export default function App() {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [busy, setBusy] = useState(false);
  const version = useRef(0),
    working = useRef(false);
  async function refresh() {
    const id = ++version.current;
    try {
      const state = await api("/state");
      if (id === version.current) {
        setData(state);
        setError("");
      }
    } catch (e) {
      if (id === version.current) setError(e.message);
    }
  }
  useEffect(() => {
    function poll() {
      if (!working.current && !document.hidden) refresh();
    }
    function restore(e) {
      if (e.persisted) {
        setData(null);
        refresh();
      }
    }
    const initial = setTimeout(refresh, 0);
    const timer = setInterval(poll, 4000);
    window.addEventListener("pageshow", restore);
    window.addEventListener("focus", poll);
    return () => {
      clearInterval(timer);
      clearTimeout(initial);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("focus", poll);
    };
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  async function run(path, body, done, onError = setToast) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    version.current++;
    try {
      const result = await api(path, body);
      if (path === "/logout") setData(null);
      await refresh();
      done?.(result);
    } catch (e) {
      onError(e.message);
      await refresh();
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  if (!data)
    return (
      <main className="wrap" role="status">
        {error || "Загрузка…"}
        {error && <button onClick={refresh}>Повторить</button>}
      </main>
    );
  const ctx = { ...data, busy, run, setToast };
  return (
    <>
      <Header {...ctx} />
      <main className="wrap" aria-busy={busy}>
        {error && (
          <p role="alert">
            {error} Данные могут быть устаревшими.{" "}
            <button onClick={refresh}>Повторить</button>
          </p>
        )}
        <Routes>
          <Route element={<Outlet key={data.user?.id} context={ctx} />}>
            {pages.map(([path, Page, roles]) => (
              <Route
                key={path}
                path={path}
                element={
                  roles.split(" ").includes(data.role) ? (
                    <Page />
                  ) : (
                    <Navigate
                      replace
                      to={data.role === "guest" ? "/login" : home(data.role)}
                    />
                  )
                }
              />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </main>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
