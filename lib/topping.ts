import { connection } from "next/server";
import { pool } from "@/lib/db";
import { AdminTopping } from "@/lib/types";

export const TOPPING_PAGE_SIZE = 10;

// 토핑 목록
export async function getAdminToppings(page: number): Promise<AdminTopping[]> {
  await connection();
  const res = await pool.query<AdminTopping>(
    `SELECT topping_id, name, price, weight_g, kcal, protein_g,
       saturated_fat_g, sodium_mg, sugar_g, carbs_g, fat_g, image_url,stock
     FROM toppings
     ORDER BY name
     LIMIT $1 OFFSET $2 `,
    [TOPPING_PAGE_SIZE, (page - 1) * TOPPING_PAGE_SIZE],
  );
  return res.rows;
}

export async function countToppings(): Promise<number> {
  await connection();
  const res = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM toppings`,
  );
  return Number(res.rows[0].total);
}

// 토핑 하나 (수정 화면용)
export async function getAdminTopping(
  topping_id: string,
): Promise<AdminTopping | null> {
  await connection();
  const res = await pool.query<AdminTopping>(
    `SELECT topping_id, name, price, weight_g, kcal, protein_g,
            saturated_fat_g, sodium_mg, sugar_g, carbs_g, fat_g, image_url, stock
     FROM toppings
     WHERE topping_id = $1`,
    [topping_id],
  );
  return res.rows[0] ?? null;
}
