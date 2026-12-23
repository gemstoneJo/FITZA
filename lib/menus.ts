import { connection } from "next/server";
import { pool } from "@/lib/db";
import { AdminMenu } from "./types";

// 디비 연결해서 전체 데이터 반환
export async function getAdminMenus(): Promise<AdminMenu[]> {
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
    GROUP BY m.menu_id,
         m.name,
         m.brand,
         m.category,
         d.price,
         m.status,
         m.stock,
         m.image_url
    ORDER BY price DESC,
         m.name;`,
  );
  return adminMenus.rows;
}
