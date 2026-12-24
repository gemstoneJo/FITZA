import { Suspense } from "react";
import Link from "next/link";
import styles from "@/app/admin/admin.module.css";
import { requireAdmin } from "@/lib/auth";
import { getAdminOrders, countOrders, ORDER_PAGE_SIZE } from "@/lib/orders";

export const instant = false;

const number = new Intl.NumberFormat("ko-KR");
const dateTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  dateStyle: "short",
  timeStyle: "short",
});

type Props = { searchParams: Promise<{ page?: string }> };

export default function AdminOrdersPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedOrdersPage searchParams={searchParams} />
    </Suspense>
  );
}

async function ProtectedOrdersPage({ searchParams }: Props) {
  await requireAdmin();
  const { page = "1" } = await searchParams;
  const currentPage = Math.max(1, Number(page) || 1);
  const orders = await getAdminOrders(currentPage);
  const total = await countOrders();
  const totalPages = Math.ceil(total / ORDER_PAGE_SIZE);

  return (
    <main className={styles.dashboard}>
      <header>
        <h1>주문 관리</h1>
        <p>들어온 주문을 최신순으로 확인해요.</p>
      </header>

      <section className={`${styles.card} ${styles.recentOrders}`}>
        <h2>주문 목록</h2>
        <p>전체 {number.format(total)}건</p>

        <div className={styles.tableScroll}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th>주문번호</th>
                <th>주문일시</th>
                <th>결제금액</th>
                <th>주문상태</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.order_id}>
                  <td>{order.order_id}</td>
                  <td>{dateTime.format(order.ordered_at)}</td>
                  <td>{number.format(order.total_price)}원</td>
                  <td>{order.status === "PAID" ? "결제 완료" : "취소"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <nav className="mt-4 flex items-center justify-center gap-4">
          {currentPage > 1 && (
            <Link href={`/admin/orders?page=${currentPage - 1}`}>이전</Link>
          )}
          <span>
            {currentPage} / {totalPages}
          </span>
          {currentPage < totalPages && (
            <Link href={`/admin/orders?page=${currentPage + 1}`}>다음</Link>
          )}
        </nav>
      </section>
    </main>
  );
}
