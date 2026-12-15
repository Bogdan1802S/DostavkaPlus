import { useState, useRef } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Download, X } from "lucide-react";
import { money, states } from "../api";
import { Assignment } from "./OperatorOrderDetail";
import { Badge } from "./OrderTracking";

function Report() {
  const dialog = useRef(null);
  const [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [fmt, setFmt] = useState("pdf"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const span = (Date.parse(end) - Date.parse(start)) / 86400000;
  async function download(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(
        "/api/report?" + new URLSearchParams({ start, end, fmt }),
      );
      if (!res.ok) throw Error();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = "deliveries." + fmt;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      dialog.current.close();
    } catch {
      setError("Не удалось получить отчёт");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button onClick={() => dialog.current.showModal()}>
        <Download />
        Отчёт по доставкам
      </button>
      <dialog ref={dialog} aria-label="Отчёт по доставкам">
        <form className="stack" onSubmit={download}>
          <div className="row">
            <h2>Отчёт по доставкам</h2>
            <button
              className="plain"
              aria-label="Закрыть"
              type="button"
              onClick={() => dialog.current.close()}
            >
              <X />
            </button>
          </div>
          <small>Выберите период доставки до 31 дня включительно</small>
          <label>
            С
            <input
              type="date"
              required
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            По
            <input
              type="date"
              required
              value={end}
              min={start}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <label>
            Формат
            <select value={fmt} onChange={(e) => setFmt(e.target.value)}>
              <option value="pdf">PDF</option>
              <option value="xlsx">Excel</option>
            </select>
          </label>
          {error && <span role="alert">{error}</span>}
          <button disabled={busy || !(span >= 0 && span < 31)}>
            Сформировать
          </button>
        </form>
      </dialog>
    </>
  );
}
export default function OperatorOrders() {
  const { orders } = useOutletContext();
  const [status, setStatus] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0);
  const digits = search.replace(/\D/g, "");
  const filtered = orders.filter(
    (o) =>
      (!status || o.status === status) &&
      (!search.trim() ||
        (digits &&
          (String(o.id).includes(digits) ||
            o.phone.replace(/\D/g, "").includes(digits)))),
  );
  return (
    <div className="stack">
      <div className="row">
        <h1>Все заказы</h1>
        <Report />
      </div>
      <div className="filters">
        <select
          aria-label="Статус"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(0);
          }}
        >
          <option value="">Все</option>
          {states.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Номер заказа или телефон"
          maxLength={20}
          placeholder="№ заказа или телефон"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </div>
      {!filtered.length ? (
        <p>Ничего не найдено</p>
      ) : (
        <div className="table">
          <table>
            <thead>
              <tr>
                {[
                  "№",
                  "Клиент",
                  "Адрес",
                  "Сумма",
                  "Статус",
                  "Курьер",
                  "Действия",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(page * 20, page * 20 + 20).map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link to={"/operator-orders/" + o.id}>{o.id}</Link>
                  </td>
                  <td>{o.customer}</td>
                  <td>{o.address}</td>
                  <td>{money(o.summary.total)}</td>
                  <td>
                    <Badge o={o} />
                  </td>
                  <Assignment o={o} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {filtered.length > 20 && (
        <div className="row">
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            Назад
          </button>
          {page + 1} / {Math.ceil(filtered.length / 20)}
          <button
            disabled={(page + 1) * 20 >= filtered.length}
            onClick={() => setPage(page + 1)}
          >
            Далее
          </button>
        </div>
      )}
    </div>
  );
}
