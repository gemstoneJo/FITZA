import { connection } from "next/server";
import { pool } from "@/lib/db";
import { AdminOrder, AdminOrderDetail, AdminOrderItem } from "@/lib/types";

export const ORDER_PAGE_SIZE = 10;

// 관리자 주문 목록: 최신순
export async function getAdminOrders(
  page: number,
  status: string,
): Promise<AdminOrder[]> {
  await connection();
  const result = await pool.query<AdminOrder>(
    `SELECT order_id, ordered_at, total_price, status
     FROM orders
     WHERE $3 = '' OR status = $3
     ORDER BY ordered_at DESC, order_id DESC
     LIMIT $1 OFFSET $2`,
    [ORDER_PAGE_SIZE, (page - 1) * ORDER_PAGE_SIZE, status],
  );
  return result.rows;
}

// 주문 수 (상태별)
export async function countOrders(status: string): Promise<number> {
  await connection();
  const result = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM orders
     WHERE $1 = '' OR status = $1`,
    [status],
  );
  return Number(result.rows[0].total);
}

// 관리자 주문 상세: 주문 하나
export async function getAdminOrder(
  order_id: string,
): Promise<AdminOrderDetail | null> {
  await connection();
  const result = await pool.query<AdminOrderDetail>(
    `SELECT order_id, ordered_at, total_price, status,
            receiver_name, phone, address, request_note,
            payment_method, delivery_fee
     FROM orders
     WHERE order_id = $1`,
    [order_id],
  );
  return result.rows[0] ?? null;
}

// 주문 하나에 담긴 상품들
export async function getAdminOrderItems(
  order_id: string,
): Promise<AdminOrderItem[]> {
  await connection();
  const result = await pool.query<AdminOrderItem>(
    `SELECT i.order_item_id, m.name, v.size, v.option, i.quantity, i.unit_price,
                i.toppings AS new_toppings, i.sides, i.drinks,
            STRING_AGG(t.name || ' ' || ot.quantity || '개', ', ') AS toppings
     FROM order_items i
     JOIN menu_variants v ON v.variant_id = i.variant_id
     JOIN menus m ON m.menu_id = v.menu_id
     LEFT JOIN order_item_toppings ot ON ot.order_item_id = i.order_item_id
     LEFT JOIN toppings t ON t.topping_id = ot.topping_id
     WHERE i.order_id = $1
     GROUP BY i.order_item_id, m.name, v.size, v.option
     ORDER BY i.order_item_id`,
    [order_id],
  );
  return result.rows;
}
