import { Suspense } from "react";
import Link from "next/link";
import {
  formatDateTime,
  formatPrice,
  getMyOrders,
  statusLabel,
} from "@/lib/myOrders";

export default function OrdersPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <Link href="/mypage" className="fitza-back">
        ← 마이페이지
      </Link>
      <h1 className="mb-6 mt-5 text-3xl font-bold">주문 내역</h1>
      <Suspense fallback={<p className="text-gray-500">불러오는 중...</p>}>
        <OrderList />
      </Suspense>
    </main>
  );
}

async function OrderList() {
  const orders = await getMyOrders();

  if (orders.length === 0) {
    return (
      <div className="fitza-card p-10 text-center">
        <p className="mb-4 text-gray-500">아직 주문이 없어요.</p>
        <Link href="/" className="fitza-button fitza-primary px-6 py-2">
          피자 보러 가기
        </Link>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {orders.map((order) => (
        <li key={order.order_id}>
          <Link
            href={`/mypage/orders/${order.order_id}`}
            className="fitza-card fitza-card-link block p-5 transition"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-500">
              <span>주문번호 {order.order_id}</span>
              <span className="fitza-tag px-2 py-1">{statusLabel(order.status)}</span>
            </div>
            <p className="mt-2 font-semibold">
              {order.menu_names ?? "주문 상품"}
            </p>
            <div className="mt-2 flex justify-between">
              <span className="text-sm text-gray-500">
                {formatDateTime(order.ordered_at)}
              </span>
              <span className="fitza-brand font-bold">
                {formatPrice(order.total_price)}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
