// import orderData from "../../../data/fitza-demo-orders-500.json";
import StatisticsView from "./statistics-view";
// import menuData from "../../../data/Pizza.json";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";

export default function AdminStatisticsPage() {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedStatisticsPage />
    </Suspense>
  );
}

async function ProtectedStatisticsPage() {
  // 관리자 권한 확인 후 통계 집계.
  await requireAdmin();
  const { pool } = await import("@/lib/db");

  // 한국시간 날짜별 결제 완료 주문 수와 상품 매출 집계.
  const { rows: dailyOrders } = await pool.query<{
    date: string;
    count: string;
    sales: string;
  }>(
    `SELECT TO_CHAR(ordered_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS date,
          COUNT(*) AS count,
          SUM(total_price - delivery_fee) AS sales
   FROM orders
   WHERE status <> 'CANCELED'
   GROUP BY date
   ORDER BY date`,
  );

  // 주문 상품을 메뉴 정보와 연결하여 날짜·카테고리·브랜드별 수량 집계.
  const { rows: dailyItems } = await pool.query<{
    date: string;
    category: string;
    brand: string;
    quantity: string;
  }>(
    `SELECT TO_CHAR(o.ordered_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS date,
          m.category, m.brand,
          SUM(oi.quantity) AS quantity
   FROM orders o
   JOIN order_items oi ON o.order_id = oi.order_id
   JOIN menu_variants v ON oi.variant_id = v.variant_id
   JOIN menus m ON v.menu_id = m.menu_id
   WHERE o.status <> 'CANCELED'
   GROUP BY date, m.category, m.brand
   ORDER BY date, m.category, m.brand`,
  );

  // 신규 주문의 사이드·음료 옵션 정보 조회.
  const { rows: dailyExtras } = await pool.query<{
    date: string;
    sides: { [id: string]: number } | null;
    drinks: { [id: string]: number } | null;
  }>(
    `SELECT TO_CHAR(o.ordered_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS date,
          oi.sides, oi.drinks
   FROM orders o
   JOIN order_items oi ON o.order_id = oi.order_id
      WHERE o.status <> 'CANCELED'`,
  );

  const daily = new Map<
    string,
    {
      date: string;
      count: number;
      sales: number;
      pizza: number;
      side: number;
      drink: number;
      brandCounts: { [brand: string]: number };
    }
  >();

  // 날짜별 주문 건수·매출을 Map에 먼저 저장.
  for (const order of dailyOrders) {
    daily.set(order.date, {
      date: order.date,
      count: Number(order.count),
      sales: Number(order.sales),
      pizza: 0,
      side: 0,
      drink: 0,
      brandCounts: {},
    });
  }

  // 동일한 날짜의 집계 데이터에 상품 판매 수량 추가.
  for (const item of dailyItems) {
    const row = daily.get(item.date);
    if (!row) continue;

    const quantity = Number(item.quantity);

    if (item.category === "피자") {
      row.pizza += quantity;
      row.brandCounts[item.brand] =
        (row.brandCounts[item.brand] ?? 0) + quantity;
    } else if (item.category === "사이드") {
      row.side += quantity;
    } else if (item.category === "음료") {
      row.drink += quantity;
    }
  }

  // 신규 주문의 추가 사이드·음료 판매 수량 누적.
  for (const item of dailyExtras) {
    const row = daily.get(item.date);
    if (!row) continue;

    for (const quantity of Object.values(item.sides ?? {})) {
      row.side += quantity;
    }

    for (const quantity of Object.values(item.drinks ?? {})) {
      row.drink += quantity;
    }
  }

  // 한국시간 기준 오늘 날짜를 통계 화면에 전달.
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return <StatisticsView daily={Array.from(daily.values())} today={today} />;
}
