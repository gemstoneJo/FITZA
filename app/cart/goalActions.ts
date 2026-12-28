"use server";

import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export type DailyGoal = { kcal: number; protein_g: number };

// 로그인 회원의 최신 인바디로 하루 영양 목표 계산
export async function getDailyGoal(): Promise<DailyGoal | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const { rows } = await pool.query<{
    weight_kg: string;
    body_fat_pct: string;
  }>(
    `SELECT weight_kg, body_fat_pct FROM inbody WHERE user_id = $1 ORDER BY measured_at DESC LIMIT 1`,
    [user.id],
  );

  if (!rows[0]) return null;

  const weight = Number(rows[0].weight_kg);
  const fatPercent = Number(rows[0].body_fat_pct);

  const leanMass = weight * (1 - fatPercent / 100); // 체지방을 뺀 몸무게 로직
  const basal = 370 + 21.6 * leanMass; // 기초대사량 (Katch(?) 공식 로직)

  return {
    kcal: Math.round(basal * 1.375), // 가벼운 활동 기준
    protein_g: Math.round(weight * 1.2), // 체중 당 1.2g
  };
}
