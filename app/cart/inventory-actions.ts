"use server";

import "server-only";
import { pool } from "@/lib/db";

export type PizzaStock = {
  menuId: string;
  stock: number;
};

export async function getPizzaStocks(
  pizzaIds: string[],
): Promise<PizzaStock[]> {
  if (!Array.isArray(pizzaIds) || pizzaIds.length === 0) {
    return [];
  }

  try {
    const ids = [...new Set(pizzaIds)].filter(
      (id) => typeof id === "string" && id.length > 0,
    );

    if (ids.length === 0) return [];

    const result = await pool.query(
      `
        SELECT menu_id, stock
        FROM public.menus
        WHERE menu_id = ANY($1::text[])
      `,
      [ids],
    );

    return result.rows.map((row) => ({
      menuId: String(row.menu_id),
      stock: Math.max(0, Number(row.stock ?? 0)),
    }));
  } catch (error) {
    console.error("피자 재고 조회 실패:", error);
    throw new Error("피자 재고 정보를 불러오지 못했습니다.");
  }
}
