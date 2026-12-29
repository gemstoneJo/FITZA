import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import styles from "./admin.module.css";
import { requireAdmin } from "@/lib/auth";
import { getAdminOrders } from "@/lib/orders";
import { statusLabels } from "@/lib/orderStatus";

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
  if (
    !process.env.DATABASE_URL ||
    (!process.env.DATABASE_SSL_CERT_PATH && !process.env.DATABASE_SSL_CERT)
  ) {
    return <dd>DB 미연결</dd>;
  }

  await connection();
  try {
    const { pool } = await import("../../lib/db");
    // 관리자 제외 일반 회원 수 집계.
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
  const { pool } = await import("../../lib/db");

  // 전체 상품 수 조회. 사이즈 및 도우 옵션 제외.
  const { rows } = await pool.query<{ count: string }>(
    "SELECT COUNT(*) AS count FROM menus",
  );
  const productCount = Number(rows[0].count);

  const today = dayInKorea.format(new Date());

  // 한국시간 기준 오늘 결제 완료 주문 수와 상품 매출 집계.
  // 상품 매출에서 배송비 제외. 조회 결과가 NULL이면 0 반환.
  const { rows: todayRows } = await pool.query<{
    count: string;
    sales: string;
  }>(
    `SELECT COUNT(*) AS count,
            COALESCE(SUM(total_price - delivery_fee), 0) AS sales
     FROM orders
     WHERE status <> 'CANCELED'
       AND (ordered_at AT TIME ZONE 'Asia/Seoul')::date = $1::date`,
    [today],
  );

  const todayCount = Number(todayRows[0].count);
  const sales = Number(todayRows[0].sales);

  // 주문 관리의 최신순 조회 함수 재사용. 첫 5건만 추출.
  const recentOrders = (await getAdminOrders(1, "")).slice(0, 5);

  // 주문 상품의 옵션 ID와 메뉴 ID를 연결하여 상품 정보 조회.
  // ANY: 최근 주문 5개에 포함된 상품만 조회.
  const { rows: recentItems } = await pool.query<{
    order_id: string;
    name: string;
    brand: string;
    size: string | null;
    quantity: number;
  }>(
    `SELECT oi.order_id, m.name, m.brand, v.size, oi.quantity
     FROM order_items oi
     JOIN menu_variants v ON oi.variant_id = v.variant_id
     JOIN menus m ON v.menu_id = m.menu_id
     WHERE oi.order_id = ANY($1::bigint[])
     ORDER BY oi.order_item_id`,
    [recentOrders.map((order) => order.order_id)],
  );

  return (
    <main className={styles.dashboard}>
      <h1>관리자 대시보드</h1>
      <p>
        운영 현황을 한눈에 확인해요. 주문·매출은 {today} 한국시간 기준이에요.
      </p>

      <dl className={styles.cards}>
        <div className={styles.card}>
          <dt>
            전체 회원 <small>(관리자 제외)</small>
          </dt>
          <MemberCount />
        </div>
        <div className={styles.card}>
          <dt>전체 상품</dt>
          <dd>{productCount}개</dd>
        </div>
        <div className={styles.card}>
          <dt>오늘 주문</dt>
          <dd>{todayCount}건</dd>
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
          <Link href="/admin/orders">전체 주문 보기</Link>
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

                // 현재 주문번호와 일치하는 상품만 추출.
                const items = recentItems.filter(
                  (item) => item.order_id === order.order_id,
                );
                const firstItem = items[0];
                const name = firstItem
                  ? `${firstItem.brand} · ${firstItem.name}${firstItem.size ? ` ${firstItem.size}` : ""}`
                  : "메뉴 없음";

                return (
                  <tr key={order.order_id}>
                    <th scope="row">{order.order_id}</th>
                    <td>
                      <time dateTime={date.toISOString()}>
                        {dayInKorea.format(date).slice(5)}{" "}
                        {hourInKorea.format(date)}
                      </time>
                    </td>
                    <td>
                      {name}
                      {firstItem ? ` × ${firstItem.quantity}` : ""}
                      {items.length > 1 ? ` 외 ${items.length - 1}종` : ""}
                    </td>
                    <td>{number.format(order.total_price)}원</td>
                    <td>{statusLabels[order.status] ?? order.status}</td>
                    <td>
                      <Link
                        href={`/admin/orders/${order.order_id}`}
                        className="underline"
                      >
                        상세 보기
                      </Link>
                    </td>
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
