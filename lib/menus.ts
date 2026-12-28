import { connection } from "next/server";
import { pool } from "@/lib/db";
import { AdminMenu, AdminMenuEdit } from "./types";

export const PAGE_SIZE = 10;

// 디비 연결해서 전체 데이터 반환
export async function getAdminMenus(
  q: string,
  page: number,
  brand: string,
): Promise<AdminMenu[]> {
  // 디비에 접속하자
  await connection();
  const adminMenus = await pool.query<AdminMenu>(
    `SELECT 
        m.menu_id,
        m.name ,
        m.brand ,
        m.category ,
        d.price ,
        COUNT(v.variant_id) AS option_count,
        m.status ,
        m.stock,
        m.image_url

    FROM menus m
    JOIN menu_variants d ON d.variant_id = m.default_variant_id -- 기본 메뉴
    LEFT JOIN menu_variants v ON v.menu_id = m.menu_id
    WHERE m.name ILIKE $1 AND ($4 = '' OR m.brand = $4)
    GROUP BY m.menu_id,
         m.name,
         m.brand,
         m.category,
         d.price,
         m.status,
         m.stock,
         m.image_url
    ORDER BY price DESC, m.name, m.menu_id
    LIMIT $2 OFFSET $3;`,
    [`%${q}%`, PAGE_SIZE, (page - 1) * PAGE_SIZE, brand],
  );
  return adminMenus.rows;
}

// 페이지 수 세서 페이지 네이션 지정
export async function countMenus(q: string, brand: string): Promise<number> {
  await connection();
  const result = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM menus
     WHERE name ILIKE $1 AND ($2 = '' OR brand = $2)`,
    [`%${q}%`, brand],
  );
  return Number(result.rows[0].total);
}

// 관리자 상품 수정 함수 생성
export async function getAdminMenu(
  menu_id: string,
): Promise<AdminMenuEdit | null> {
  await connection();
  const result = await pool.query<AdminMenuEdit>(
    `SELECT m.menu_id, m.name, m.description, d.price, m.status, m.stock,
            d.total_weight_g, d.kcal, d.protein_g, d.saturated_fat_g,
            d.sodium_mg, d.sugar_g, d.carbs_g, d.fat_g
     FROM menus m
     JOIN menu_variants d ON d.variant_id = m.default_variant_id
     WHERE m.menu_id = $1`,
    [menu_id],
  );
  return result.rows[0] ?? null;
}
