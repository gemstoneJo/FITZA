import { connection } from "next/server";
import { pool } from "@/lib/db";

export async function getSoldOutIds(): Promise<string[]> {
  await connection();
  const result = await pool.query<{ menu_id: string }>(
    `SELECT menu_id FROM menus WHERE stock = 0 OR stock IS NULL OR status <> '판매 중'`,
  );
  return result.rows.map((row) => row.menu_id);
}
