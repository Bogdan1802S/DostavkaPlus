import { useParams, useOutletContext } from "react-router-dom";
export function useOrder() {
  const { orders } = useOutletContext();
  const { orderId } = useParams();
  return orders.find((o) => String(o.id) === orderId);
}
