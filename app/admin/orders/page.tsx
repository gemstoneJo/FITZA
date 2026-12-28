import { Suspense } from "react";
import Link from "next/link";
import styles from "@/app/admin/admin.module.css";
import { requireAdmin } from "@/lib/auth";
import { getAdminOrders, countOrders, ORDER_PAGE_SIZE } from "@/lib/orders";
import { statusLabels } from "@/lib/orderStatus";
import StatusButton from "@/app/admin/orders/statusButton";
import CancelButton from "@/app/admin/orders/cancelButton";

export const instant = false;

const number = new Intl.NumberFormat("ko-KR");
const dateTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  dateStyle: "short",
  timeStyle: "short",
});

type Props = { searchParams: Promise<{ page?: string; status?: string }> };

const statuses = [
  { value: "", label: "전체" },
  { value: "PAID", label: "결제 완료" },
  { value: "DELIVERING", label: "배달중" },
  { value: "DELIVERED", label: "배달완료" },
  { value: "CANCELED", label: "취소" },
];

export default function AdminOrdersPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedOrdersPage searchParams={searchParams} />
    </Suspense>
  );
}

async function ProtectedOrdersPage({ searchParams }: Props) {
  await requireAdmin();
  const { page = "1", status = "" } = await searchParams;
  const currentPage = Math.max(1, Number(page) || 1);
  const orders = await getAdminOrders(currentPage, status);
  const total = await countOrders(status);
  const totalPages = Math.ceil(total / ORDER_PAGE_SIZE);

  return (
    <main className={styles.dashboard}>
      <header>
        <h1>주문 관리</h1>
        <p>들어온 주문을 최신순으로 확인해요.</p>
      </header>

      <section className={`${styles.card} ${styles.recentOrders}`}>
        <h2>주문 목록</h2>
        <p>{number.format(total)}건</p>

        <div className="my-4 flex gap-2">
          {statuses.map((item) => (
            <Link
              key={item.value}
              href={{
                pathname: "/admin/orders",
                query: { status: item.value },
              }}
              className={`rounded border px-4 py-2 ${
                status === item.value
                  ? "bg-black text-white"
                  : "bg-white text-black"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className={styles.tableScroll}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th>주문번호</th>
                <th>주문일시</th>
                <th>결제금액</th>
                <th>주문상태</th>
                <th>배달 처리</th>
                <th>주문 취소</th>
                <th>상세</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.order_id}>
                  <td>{order.order_id}</td>
                  <td>{dateTime.format(order.ordered_at)}</td>
                  <td>{number.format(order.total_price)}원</td>
                  <td>{statusLabels[order.status] ?? order.status}</td>
                  <td>
                    <StatusButton
                      order_id={order.order_id}
                      status={order.status}
                    />
                  </td>
                  <td>
                    {order.status === "PAID" && (
                      <CancelButton order_id={order.order_id} />
                    )}
                  </td>
                  <td>
                    <Link
                      href={`/admin/orders/${order.order_id}`}
                      className="whitespace-nowrap rounded-lg border border-[#e2ded5] px-3 py-2 font-bold"
                    >
                      상세 보기
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <nav className="mt-4 flex items-center justify-center gap-4">
          {currentPage > 1 && (
            <Link
              href={{
                pathname: "/admin/orders",
                query: { status, page: currentPage - 1 },
              }}
            >
              이전
            </Link>
          )}
          <span>
            {currentPage} / {totalPages}
          </span>
          {currentPage < totalPages && (
            <Link
              href={{
                pathname: "/admin/orders",
                query: { status, page: currentPage + 1 },
              }}
            >
              다음
            </Link>
          )}
        </nav>
      </section>
    </main>
  );
}
