import { connection } from "next/server";
import "server-only";
import { redirect } from "next/navigation";
// import { pool } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: string;
};

/** 지금 로그인한 사람 정보. 로그인 안 했으면 null */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  await connection(); // 요청마다 실행 (미리 그리지 않기)
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;
  // 로그인한 사용자의 회원 정보 조회 시에만 DB 모듈 로드.
  const { pool } = await import("@/lib/db");

  // 이름·권한은 우리 profile 테이블에서 가져옴
  const { rows } = await pool.query<{ name: string; role: string }>(
    "SELECT name, role FROM profiles WHERE profile_id = $1",
    [claims.sub],
  );

  return {
    id: claims.sub,
    email: String(claims.email ?? ""),
    name: rows[0]?.name ?? "회원",
    role: rows[0]?.role ?? "USER",
  };
}

/** 로그인 필수 페이지에서 사용: 비로그인이면 로그인 화면으로 */
export async function requireUser(currentPath: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(currentPath)}`);
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();

  // 비로그인 사용자는 로그인 안내 페이지로 이동.
  if (!user) redirect("/admin/login");

  // 일반 회원은 접근 제한 페이지로 이동.
  if (user.role !== "ADMIN") redirect("/admin/denied");

  return user;
}
