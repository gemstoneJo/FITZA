import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getAdminMembers } from "@/lib/admin-members";
import Link from "next/link";

import styles from "../admin.module.css";

export const instant = false;

type Props = { searchParams: Promise<{ q?: string }> };

export default function AdminMembersPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedMembersPage searchParams={searchParams} />
    </Suspense>
  );
}

async function ProtectedMembersPage({ searchParams }: Props) {
  await requireAdmin();

  // 주소의 ?q=검색어 값을 받아 회원 조회 함수에 전달.
  const { q = "" } = await searchParams;
  const members = await getAdminMembers(q);

  return (
    <main className={styles.dashboard}>
      <section className={styles.card}>
        <h2>회원 목록</h2>
        <p>전체 {members.length}명 · 관리자 제외</p>
        <form method="get" className={styles.filters}>
          <input
            name="q"
            placeholder="이름 또는 이메일 검색"
            defaultValue={q}
            aria-label="회원 검색"
          />
          <button type="submit">검색</button>
        </form>

        <div className={styles.tableScroll}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th>이름</th>
                <th>이메일</th>
                <th>가입일</th>
                <th>상세</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.profile_id}>
                  <td>{member.name}</td>
                  <td>{member.email ?? "미등록"}</td>
                  <td>
                    {member.created_date.toLocaleDateString("ko-KR", {
                      timeZone: "Asia/Seoul",
                    })}
                  </td>
                  {/* TODO: 회원 상세 페이지 연결 예정. */}
                  <td>
                    <Link
                      href={`/admin/members/${member.profile_id}`}
                      className="underline"
                    >
                      상세 보기
                    </Link>
                  </td>
                </tr>
              ))}
              {members.length === 0 && (
                <tr>
                  <td colSpan={4}>등록된 회원이 없습니다.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
