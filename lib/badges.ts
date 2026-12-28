import { connection } from "next/server";
import { pool } from "@/lib/db";
import { BadgeRule } from "@/lib/types";

// 배지 기준 전체
export async function getBadgeRules(): Promise<BadgeRule[]> {
  await connection();
  const result = await pool.query<BadgeRule>(
    `SELECT badge, label, nutrient, comparison, threshold
     FROM badge_rules
     ORDER BY badge_rule_id`,
  );
  return result.rows;
}
