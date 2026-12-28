"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getBadgeRules } from "@/lib/badges";

// 배지 기준 저장
export async function updateBadgeRules(
  prevState: string,
  formData: FormData,
): Promise<string> {
  await requireAdmin();
  const rules = await getBadgeRules();

  // 모든 값을 먼저 검사
  for (const rule of rules) {
    const value = String(formData.get(rule.badge) ?? "").trim();
    if (!value || Number.isNaN(Number(value)) || Number(value) < 0)
      return `${rule.label} 기준은 0 이상의 숫자로 입력해 주세요.`;
  }

  try {
    for (const rule of rules) {
      const value = String(formData.get(rule.badge) ?? "").trim();
      await pool.query(
        `UPDATE badge_rules
         SET threshold = $1, updated_at = NOW()
         WHERE badge = $2`,
        [value, rule.badge],
      );
    }
  } catch (error) {
    console.error(error);
    return "배지 기준 저장에 실패했습니다.";
  }

  revalidatePath("/admin/badges");
  return "저장했습니다.";
}
