import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import menuData from "../../data/Pizza.json";
import orderData from "../../data/fitza-demo-orders-500.json";
import styles from "./admin.module.css";
import { requireAdmin } from "@/lib/auth";

export const instant = false;

const dayInKorea = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const hourInKorea = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const number = new Intl.NumberFormat("ko-KR");

async function MemberCount() {
  // 관리자 권한 검사가 붙기 전에는 배포 환경에서 실제 DB를 조회하지 않아요.
  if (process.env.NODE_ENV !== "development") return <dd>권한 연결 전</dd>;
  if (!process.env.DATABASE_URL || !process.env.DATABASE_SSL_CERT_PATH) {
    return <dd>DB 미연결</dd>;
  }

  await connection();
  try {
    const { pool } = await import("../../lib/db");
    const { rows } = await pool.query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM profiles WHERE lower(role) = 'user'",
    );
    return <dd>{number.format(Number(rows[0].count))}명</dd>;
  } catch {
    return <dd>조회 실패</dd>;
  }
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedAdminPage />
    </Suspense>
  );
}

async function ProtectedAdminPage() {
  // 관리자 권한 확인 후 대시보드 데이터 조회.
  await requireAdmin();
  const names = new Map<string, string>();
  for (const pizza of menuData.items) {
    for (const variant of pizza.variants) {
      const size = variant.size ? ` ${variant.size}` : "";
      names.set(variant.id, `${pizza.brand} · ${pizza.name}${size}`);
    }
  }
  for (const item of [...menuData.sides, ...menuData.drinks]) {
    names.set(item.id, item.name);
  }

  const today = orderData.date_basis;
  const paidToday = orderData.orders.filter(
    (order) =>
      order.status === "PAID" &&
      dayInKorea.format(new Date(order.ordered_at)) === today,
  );
  const sales = paidToday.reduce(
    (sum, order) => sum + order.total_price - order.delivery_fee,
    0,
  );
  const productCount =
    menuData.items.length + menuData.sides.length + menuData.drinks.length;
  const recentOrders = [...orderData.orders]
    .sort((a, b) => Date.parse(b.ordered_at) - Date.parse(a.ordered_at))
    .slice(0, 5);

  return (
    <main className={styles.dashboard}>
      <h1>관리자 대시보드</h1>
      <p>운영 현황을 한눈에 확인해요. 주문·매출은 {today} 시연 기준이에요.</p>

      <dl className={styles.cards}>
        <div className={styles.card}>
          <dt>
            전체 회원 <small>일반 회원만 · 시연 기준</small>
          </dt>
          <dd>2명</dd>
        </div>
        <div className={styles.card}>
          <dt>전체 상품</dt>
          <dd>{productCount}개</dd>
        </div>
        <div className={styles.card}>
          <dt>오늘 주문</dt>
          <dd>{paidToday.length}건</dd>
        </div>
        <div className={styles.card}>
          <dt>오늘 상품 매출</dt>
          <dd>{number.format(sales)}원</dd>
        </div>
      </dl>

      <section className={`${styles.card} ${styles.recentOrders}`}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>최근 주문</h2>
            <p>최신 5건 · 총 결제액은 배송비를 포함해요.</p>
          </div>
          <button type="button" disabled>
            전체 주문 보기
          </button>
        </div>
        <div className={styles.tableScroll}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th scope="col">주문번호</th>
                <th scope="col">주문시각</th>
                <th scope="col">구성</th>
                <th scope="col">총 결제액</th>
                <th scope="col">상태</th>
                <th scope="col">상세</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((order) => {
                const date = new Date(order.ordered_at);
                const firstItem = order.items[0];
                const name = firstItem
                  ? (names.get(firstItem.variant_id) ?? "메뉴")
                  : "메뉴 없음";
                return (
                  <tr key={order.seed_order_key}>
                    <th scope="row">{order.seed_order_key}</th>
                    <td>
                      <time dateTime={order.ordered_at}>
                        {dayInKorea.format(date).slice(5)}{" "}
                        {hourInKorea.format(date)}
                      </time>
                    </td>
                    <td>
                      {name}
                      {firstItem ? ` × ${firstItem.quantity}` : ""}
                      {order.items.length > 1
                        ? ` 외 ${order.items.length - 1}종`
                        : ""}
                    </td>
                    <td>{number.format(order.total_price)}원</td>
                    <td>{order.status === "PAID" ? "결제 완료" : "취소"}</td>
                    <td>연결 예정</td>
                  </tr>
                );
              })}
              {!recentOrders.length && (
                <tr>
                  <td colSpan={6}>아직 주문 내역이 없어요.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.statsBanner}>
        <div>
          <h2>주문과 매출 흐름이 궁금한가요?</h2>
          <p>기간별 추이와 판매 비율을 볼 수 있어요.</p>
        </div>
        <Link href="/admin/statistics">통계 보기 →</Link>
      </section>
    </main>
  );
}
