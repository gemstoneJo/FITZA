"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { restoreStock } from "@/lib/stockRestore";

export type CancelResult = { ok: true } | { ok: false; message: string };

export async function cancelMyOrder(orderId: string): Promise<CancelResult> {
  // 1. 로그인 확인
  const user = await requireUser("/mypage/orders");

  if (!/^\d{1,18}$/.test(orderId)) {
    return { ok: false, message: "주문을 찾을 수 없어요." };
  }

  // 2. 내 주문이고, 결제 완료일 때만 취소
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE orders
       SET status = 'CANCELED'
       WHERE order_id = $1 AND user_id = $2 AND status = 'PAID'`,
      [orderId, user.id],
    );
    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return {
        ok: false,
        message: "취소할 수 없는 주문이에요. 새로고침해 주세요.",
      };
    }

    await restoreStock(client, orderId);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("주문 취소 실패:", error);
    return {
      ok: false,
      message: "취소하지 못했어요. 잠시 후 다시 시도해 주세요.",
    };
  } finally {
    client.release();
  }

  // 3. 목록과 상세 화면을 새로 그리기
  revalidatePath("/mypage/orders");
  revalidatePath(`/mypage/orders/${orderId}`);
  return { ok: true };
}
