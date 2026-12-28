import { connection } from "next/server";
import { pool } from "@/lib/db";
import { AdminOrder } from "@/lib/types";

export const ORDER_PAGE_SIZE = 10;

// 관리자 주문 목록: 최신순
export async function getAdminOrders(page: number): Promise<AdminOrder[]> {
  await connection();
  const result = await pool.query<AdminOrder>(
    `SELECT order_id, ordered_at, total_price, status
     FROM orders
     ORDER BY ordered_at DESC, order_id DESC
     LIMIT $1 OFFSET $2`,
    [ORDER_PAGE_SIZE, (page - 1) * ORDER_PAGE_SIZE],
  );
  return result.rows;
}

// 전체 주문 수
export async function countOrders(): Promise<number> {
  await connection();
  const result = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM orders`,
  );
  return Number(result.rows[0].total);
}
