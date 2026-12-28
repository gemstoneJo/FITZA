import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "@/app/admin/admin.module.css";
import { requireAdmin } from "@/lib/auth";
import { getAdminOrder, getAdminOrderItems } from "@/lib/orders";
import { getOptionText } from "@/lib/orderOptions";
import CancelButton from "@/app/admin/orders/cancelButton";
import { statusLabels } from "@/lib/orderStatus";
import StatusButton from "@/app/admin/orders/statusButton";

export const instant = false;

const number = new Intl.NumberFormat("ko-KR");
const dateTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  dateStyle: "short",
  timeStyle: "short",
});

// DB에 저장된 결제 방법을 화면용 글자로 바꾸기
const paymentLabels: Record<string, string> = {
  card: "카드",
  easy: "간편 결제",
};

type Props = { params: Promise<{ id: string }> };

export default function AdminOrderPage({ params }: Props) {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <OrderDetail params={params} />
    </Suspense>
  );
}

async function OrderDetail({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  // 주문번호가 숫자가 아니면 404
  if (!Number.isInteger(Number(id))) notFound();

  const order = await getAdminOrder(id);
  if (!order) notFound();
  const items = await getAdminOrderItems(id);

  return (
    <main className={styles.dashboard}>
      <header>
        <h1>주문 상세</h1>
        <Link href="/admin/orders">목록으로</Link>
      </header>

      <section className={`${styles.card} ${styles.recentOrders}`}>
        <h2>주문 정보</h2>
        <p>주문번호: {order.order_id}</p>
        <p>주문일시: {dateTime.format(order.ordered_at)}</p>
        <p>주문상태: {statusLabels[order.status] ?? order.status}</p>
        <p>
          결제방법:{" "}
          {paymentLabels[order.payment_method] ?? order.payment_method}
        </p>
        <p>배달비: {number.format(order.delivery_fee)}원</p>
        <p>결제금액: {number.format(order.total_price)}원</p>
        <StatusButton order_id={order.order_id} status={order.status} />
        {order.status === "PAID" && <CancelButton order_id={order.order_id} />}
      </section>
      <section className={`${styles.card} ${styles.recentOrders}`}>
        <h2>배송 정보</h2>
        <p>받는 사람: {order.receiver_name}</p>
        <p>연락처: {order.phone}</p>
        <p>주소: {order.address}</p>
        <p>요청사항: {order.request_note ?? "없음"}</p>
      </section>
      <section className={`${styles.card} ${styles.recentOrders}`}>
        <h2>주문 상품</h2>
        <div className={styles.tableScroll}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th>상품명</th>
                <th>옵션</th>
                <th>토핑</th>
                <th>사이드·음료</th>
                <th>수량</th>
                <th>단가</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.order_item_id}>
                  <td>{item.name}</td>
                  <td>{item.size ? `${item.size} ${item.option}` : "-"}</td>
                  <td>
                    {item.toppings ?? (getOptionText(item.new_toppings) || "-")}
                  </td>
                  <td>
                    {getOptionText({ ...item.sides, ...item.drinks }) || "-"}
                  </td>
                  <td>{item.quantity}개</td>
                  <td>{number.format(item.unit_price)}원</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
