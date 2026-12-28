import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getAdminMember, getMemberOrders } from "@/lib/admin-members";
import styles from "../../admin.module.css";
import Link from "next/link";
import { statusLabels } from "@/lib/orderStatus";

export const instant = false;

type Props = { params: Promise<{ id: string }> };

export default function AdminMemberDetailPage({ params }: Props) {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedMemberDetailPage params={params} />
    </Suspense>
  );
}

async function ProtectedMemberDetailPage({ params }: Props) {
  await requireAdmin();

  // 주소에 포함된 회원 ID로 상세 정보 조회.
  const { id } = await params;
  const member = await getAdminMember(id);
  // 존재하지 않는 회원 ID에 대한 예외 처리.
  if (!member) {
    return <p>회원을 찾을 수 없습니다.</p>;
  }

  // 존재하는 회원의 주문 내역만 조회.
  const orders = await getMemberOrders(id);

  return (
    <main className={styles.dashboard}>
      <h1>회원 상세 정보</h1>
      <Link href="/admin/members">회원 목록으로 돌아가기</Link>
      <section className={styles.card}>
        <h2>{member.name}</h2>
        <p>이메일: {member.email ?? "미등록"}</p>
        <p>연락처: {member.phone ?? "미등록"}</p>
        <p>주소: {member.address ?? "미등록"}</p>
        <p>
          가입일:{" "}
          {member.created_date.toLocaleDateString("ko-KR", {
            timeZone: "Asia/Seoul",
          })}
        </p>
      </section>
      <section className={styles.card}>
        <h2>주문 내역</h2>
        <p>전체 {orders.length}건</p>

        <div className={styles.tableScroll}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th>주문 번호</th>
                <th>주문일</th>
                <th>결제 금액</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.order_id}>
                  <td>
                    <Link href={`/admin/orders/${order.order_id}`}>
                      {order.order_id}
                    </Link>
                  </td>
                  <td>
                    {order.ordered_at.toLocaleDateString("ko-KR", {
                      timeZone: "Asia/Seoul",
                    })}
                  </td>
                  <td>{order.total_price.toLocaleString("ko-KR")}원</td>
                  <td>{statusLabels[order.status] ?? order.status}</td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={4}>주문 내역이 없습니다.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
