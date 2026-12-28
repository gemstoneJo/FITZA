"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

// 주문 취소: 결제 완료일 때만
export async function cancelOrder(
  prevState: string,
  formData: FormData,
): Promise<string> {
  await requireAdmin();
  const order_id = String(formData.get("order_id") ?? "").trim();

  try {
    const result = await pool.query(
      `UPDATE orders
              SET status = 'CANCELED'
       WHERE order_id = $1 AND status = 'PAID'`,
      [order_id],
    );
    if (result.rowCount === 0) return "취소할 수 없는 주문입니다.";
  } catch (error) {
    console.error(error);
    return "주문 취소에 실패했습니다.";
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${order_id}`);
  return "";
}
