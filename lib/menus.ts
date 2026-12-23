import { connection } from "next/server";
import { pool } from "@/lib/db";
import { AdminMenu } from "./types";

export const PAGE_SIZE = 10;

// 디비 연결해서 전체 데이터 반환
export async function getAdminMenus(
  q: string,
  page: number,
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
    WHERE m.name ILIKE $1
    GROUP BY m.menu_id,
         m.name,
         m.brand,
         m.category,
         d.price,
         m.status,
         m.stock,
         m.image_url
    ORDER BY price DESC,
         m.name, m.menu_id
    LIMIT $2 OFFSET $3;`,
    [`%${q}%`, PAGE_SIZE, (page - 1) * 10],
  );
  return adminMenus.rows;
}

// ILIKE -> 검색 기능 시에 나와 비슷한 검색어 전부 검색 ex) 치즈라고 검색 시에 치즈피자, 콰트로 치츠 피자, 치즈 토핑 다 들어옴

export async function countMenus(q: string): Promise<number> {
  await connection();
  const result = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM menus WHERE name ILIKE $1`,
    [`%${q}%`],
  );
  return Number(result.rows[0].total);
}
