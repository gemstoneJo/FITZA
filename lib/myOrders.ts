import "server-only";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import pizzaData from "@/data/Pizza.json";

export type MyOrder = {
  order_id: string;
  ordered_at: Date;
  status: string;
  total_price: number;
  menu_names: string | null;
};

export type MyOrderDetail = {
  order_id: string;
  ordered_at: Date;
  status: string;
  total_price: number;
  delivery_fee: number;
  receiver_name: string;
  phone: string;
  address: string;
  request_note: string | null;
  payment_method: string;
};

type Options = Record<string, number>; // 예: {"topping_common_bacon": 2 }

export type MyOrderItem = {
  order_item_id: string;
  pizza_name: string;
  variant_name: string | null;
  quantity: number;
  total_price: number;
  toppings: Options | null;
  sides: Options | null;
  drinks: Options | null;
};

/** 내 주문 목록 (최신순) */
export async function getMyOrders(): Promise<MyOrder[]> {
  const user = await requireUser("/mypage/orders");

  const { rows } = await pool.query<MyOrder>(
    `SELECT o.order_id, o.ordered_at, o.status, o.total_price,(SELECT string_agg(oi.pizza_name, ', ' ORDER BY oi.order_item_id)
        FROM order_items oi
        WHERE oi.order_id = o.order_id) AS menu_names
        FROM orders o
        WHERE o.user_id = $1
        ORDER BY o.ordered_at DESC, o.order_id DESC`,
    [user.id],
  );
  return rows;
}

/** 내 주문 한 건. 없거나 남의 주문이면 null */
export async function getMyOrder(orderId: string) {
  const user = await requireUser(
    `/mypage/orders/${encodeURIComponent(orderId)}`,
  );

  // 주문번호가 숫자가 아니면 DB에 물어보지 않음
  if (!/^\d{1,18}$/.test(orderId)) return null;

  // 1. 주문 정보(order_id와 user_id를 둘 다 확인)
  const { rows: orders } = await pool.query<MyOrderDetail>(
    `SELECT order_id, ordered_at, status, total_price, delivery_fee, receiver_name, phone, address, request_note, payment_method
        FROM orders
        WHERE order_id = $1 AND user_id = $2`,
    [orderId, user.id],
  );
  const order = orders[0];
  if (!order) return null;

  // 2. 주문한 피자와 추가 옵션
  const { rows: items } = await pool.query<MyOrderItem>(
    `SELECT order_item_id, 
        COALESCE(pizza_name, '주문 상품') AS pizza_name,
        variant_name, quantity,
        COALESCE(total_price, unit_price * quantity)::int AS total_price,
        toppings, sides, drinks
        FROM order_items
        WHERE order_id = $1
        ORDER BY order_item_id`,
    [orderId],
  );

  return { order, items };
}

const ALL_OPTIONS = [
  ...pizzaData.toppings,
  ...pizzaData.sides,
  ...pizzaData.drinks,
];

/** DB에는 옵션 id만 있어서 이름으로 바꿈. 예: "베이컨 x 2" */
export function optionNames(options: Options | null) {
  return Object.entries(options ?? {})
    .filter(([, quantity]) => quantity > 0)
    .map(([id, quantity]) => {
      const name = ALL_OPTIONS.find((option) => option.id === id)?.name ?? id;
      return `${name} x ${quantity}`;
    });
}

/** 12000 -> "12,000원" */
export function formatPrice(price: number) {
  return `${price.toLocaleString("ko-KR")}원`;
}

/** 한국 시간 날짜와 시각 */
export function formatDateTime(date: Date) {
  return date.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** DB의 주문 상태를 한글로 */
export function statusLabel(status: string) {
  if (status === "PAID") return "결제 완료";
  if (status === "CANCELED") return "취소";
  return status;
}

/** DB의 결제 수단을 한글로 */
export function paymentLabel(method: string) {
  if (method === "card") return "카드";
  if (method === "easy") return "간편결제";
  return method;
}
