import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  formatDateTime,
  formatPrice,
  getMyOrder,
  optionNames,
  paymentLabel,
  statusLabel,
} from "@/lib/myOrders";
import CancelOrderButton from "./CancelOrderButton";

type Props = {
  params: Promise<{ id: string }>;
};

export default function OrderDetailPage({ params }: Props) {
  return (
    <main className="mx-auto w-full max-w-2xl p-6">
      <Link
        href="/mypage/orders"
        className="text-sm text-gray-500 hover:underline"
      >
        ← 주문 내역
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-bold">주문 상세</h1>
      <Suspense fallback={<p className="text-gray-500">불러오는 중...</p>}>
        <OrderDetail params={params} />
      </Suspense>
    </main>
  );
}

async function OrderDetail({ params }: Props) {
  const { id } = await params;
  const result = await getMyOrder(id);
  if (!result) notFound();

  const { order, items } = result;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-lg border p-6">
        <InfoRow label="주문번호" value={order.order_id} />
        <InfoRow label="주문일시" value={formatDateTime(order.ordered_at)} />
        <InfoRow label="상태" value={statusLabel(order.status)} />
      </section>

      <section className="rounded-lg border p-6">
        <h2 className="mb-2 text-lg font-semibold">주문 상품</h2>
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.order_item_id} className="py-3">
              <div className="flex justify-between gap-4">
                <p className="font-semibold">
                  {item.pizza_name} x {item.quantity}
                </p>
                <p className="shrink-0">{formatPrice(item.total_price)}</p>
              </div>
              <p className="text-sm text-gray-500">{item.variant_name}</p>
              {/* 토핑·사이드·음료를 한 줄씩 보여 줌 */}
              {[
                ...optionNames(item.toppings),
                ...optionNames(item.sides),
                ...optionNames(item.drinks),
              ].map((text) => (
                <p key={text} className="text-sm text-gray-500">
                  + {text}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border p-6">
        <h2 className="mb-2 text-lg font-semibold">배달 정보</h2>
        <InfoRow label="받는 분" value={order.receiver_name} />
        <InfoRow label="연락처" value={order.phone} />
        <InfoRow label="주소" value={order.address} />
        <InfoRow label="요청사항" value={order.request_note || "없음"} />
      </section>

      <section className="rounded-lg border p-6">
        <h2 className="mb-2 text-lg font-semibold">결제 정보</h2>
        <InfoRow label="결제 수단" value={paymentLabel(order.payment_method)} />
        <InfoRow label="배달비" value={formatPrice(order.delivery_fee)} />
        <InfoRow label="총 금액" value={formatPrice(order.total_price)} />
      </section>

      {/* 결제 완료일 때만 취소 버튼을 보여 줌 */}
      {order.status === "PAID" && (
        <CancelOrderButton orderId={order.order_id} />
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 py-1">
      <span className="w-20 shrink-0 text-gray-500">{label}</span>
      <span>{value}</span>
    </div>
  );
}
