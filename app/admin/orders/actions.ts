"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { nextStatus } from "@/lib/orderStatus";
import { restoreStock } from "@/lib/stockRestore";

// 주문 취소: 결제 완료일 때만
export async function cancelOrder(
  prevState: string,
  formData: FormData,
): Promise<string> {
  await requireAdmin();
  const order_id = String(formData.get("order_id") ?? "").trim();

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE orders
       SET status = 'CANCELED'
       WHERE order_id = $1 AND status = 'PAID'`,
      [order_id],
    );
    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return "취소할 수 없는 주문입니다.";
    }

    await restoreStock(client, order_id);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    return "주문 취소에 실패했습니다.";
  } finally {
    client.release();
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${order_id}`);
  return "";
}

// 다음 상태로 바꾸기
export async function moveOrderStatus(
  prevState: string,
  formData: FormData,
): Promise<string> {
  await requireAdmin();
  const order_id = String(formData.get("order_id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const next = nextStatus[status];
  if (!next) return "상태를 바꿀 수 없는 주문입니다.";

  try {
    const result = await pool.query(
      `UPDATE orders
       SET status = $1
       WHERE order_id = $2 AND status = $3`,
      [next, order_id, status],
    );
    if (result.rowCount === 0)
      return "이미 바뀐 주문입니다. 새로고침해 주세요.";
  } catch (error) {
    console.error(error);
    return "상태 변경에 실패했습니다.";
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${order_id}`);
  return "";
}
