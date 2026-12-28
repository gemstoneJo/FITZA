"use server";

import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";

// 시연에 쓰는 계정은 실수로 지우지 못하게 막음
const PROTECTED_EMAILS = ["user@fitza.com", "demo@fitza.com"];

export type WithdrawResult = { ok: true } | { ok: false; message: string };

export async function withdraw(): Promise<WithdrawResult> {
  // 1. 본인 확인 (누구를 지울지는 서버가 정함)
  const user = await requireUser("/mypage");

  if (user.role === "ADMIN" || PROTECTED_EMAILS.includes(user.email)) {
    return { ok: false, message: "관리자·시연용 계정은 탈퇴할 수 없어요." };
  }

  // 2.트랜잭션: 전부 성공하거나, 전부 취소
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 주문 기록은 매출 통계에 필요하니 남기고, 회원 연결만 끊기
    await client.query("UPDATE orders SET user_id = NULL WHERE user_id = $1", [
      user.id,
    ]);
    await client.query("DELETE FROM public.carts WHERE user_id = $1", [
      user.id,
    ]);
    await client.query("DELETE FROM inbody WHERE user_id = $1", [user.id]);
    await client.query("DELETE FROM profiles WHERE profile_id = $1", [user.id]);
    // 로그인 계정 삭제 (안 지우면 탈퇴 후에도 로그인됨)
    await client.query("DELETE FROM auth.users WHERE id = $1", [user.id]);

    await client.query("COMMIT");
    return { ok: true };
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("회원 탈퇴 실패:", error);
    return {
      ok: false,
      message: "탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요.",
    };
  } finally {
    client.release();
  }
}
