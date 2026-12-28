import "server-only";
import { requireUser } from "@/lib/auth";

export type MyProfile = {
  email: string;
  name: string;
  phone: string | null;
  address: string | null;
  createdDate: Date | null;
};

/** 로그인한 사람의 회원정보. 비로그인이면 로그인 화면으로 이동 */
export async function getMyProfile(currentPath: string): Promise<MyProfile> {
  // 1. 누가 로그인했는지 확인
  const user = await requireUser(currentPath);

  // 2. 그 사람의 정보만 DB에서 조회
  const { pool } = await import("@/lib/db");
  const { rows } = await pool.query<{
    phone: string | null;
    address: string | null;
    created_date: Date;
  }>(
    "SELECT phone, address, created_date FROM profiles WHERE profile_id = $1",
    [user.id],
  );

  // 3. 화면에서 쓰기 좋은 모양으로 돌려주기
  return {
    email: user.email,
    name: user.name,
    phone: rows[0]?.phone ?? null,
    address: rows[0]?.address ?? null,
    createdDate: rows[0]?.created_date ?? null,
  };
}
