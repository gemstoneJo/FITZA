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

export type AdminMemberDetail = {
  profile_id: string;
  name: string;
  email: string | null;
  created_date: Date;
  address: string | null;
  phone: string | null;
};

export async function getAdminMember(id: string) {
  // 선택한 회원 ID를 기준으로 상세 정보 조회
  const { rows } = await pool.query<AdminMemberDetail>(
    `SELECT p.profile_id, p.name, u.email, p.created_date, p.address, p.phone FROM profiles p
LEFT JOIN auth.users u ON p.profile_id = u.id
WHERE p.role = 'USER'
  AND p.profile_id::text = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export type MemberOrder = {
  order_id: string;
  ordered_at: Date;
  total_price: number;
  status: string;
};

export async function getMemberOrders(id: string) {
  // 선택한 회원 ID를 기준으로 조회
  const { rows } = await pool.query<MemberOrder>(
    `SELECT order_id, ordered_at, total_price, status FROM orders WHERE user_id = $1::uuid
    ORDER BY ordered_at DESC, order_id DESC`,
    [id],
  );
  return rows;
}
