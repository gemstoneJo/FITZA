import "server-only";
import { pool } from "@/lib/db";

export type AdminMember = {
  profile_id: string;
  name: string;
  email: string | null;
  created_date: Date;
};

export async function getAdminMembers(keyword: string = "") {
  // profiles에 없는 이메일은 인증 테이블에서 조회
  const { rows } = await pool.query<AdminMember>(
    `SELECT p.profile_id, p.name, u.email, p.created_date FROM profiles p
    LEFT JOIN auth.users u ON p.profile_id = u.id
    WHERE p.role = 'USER'
      AND (p.name ILIKE $1 OR u.email ILIKE $1)
    ORDER BY p.created_date DESC`,
    [`%${keyword}%`],
  );
  return rows;
}
