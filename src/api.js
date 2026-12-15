export async function api(path, body) {
  let res;
  try {
    res = await fetch("/api" + path, {
      method: body === undefined ? "GET" : body === null ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json", "X-Delivery": "1" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw Error("Нет связи с сервером");
  }
  const data = await res.json().catch(() => {
    throw Error("Сервер недоступен");
  });
  if (!res.ok) throw Error(data.detail || "Не удалось выполнить запрос");
  return data;
}
export const home = (role) =>
  ({ courier: "/courier-orders", operator: "/operator-orders" })[role] || "/";
export const count = (cart) =>
  cart.items.reduce((sum, i) => sum + i.quantity, 0);
export const money = (n) => (n / 100).toLocaleString("ru-RU") + " ₽";
export const date = (s) => s.slice(0, 10).split("-").reverse().join(".");
export const interval = (h) => h + ":00–" + (h + 1) + ":00";
export const states = ["Принят", "Собирается", "В пути", "Доставлен"];
