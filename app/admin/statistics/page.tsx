import orderData from "../../../data/fitza-demo-orders-500.json";
import StatisticsView from "./statistics-view";
import menuData from "../../../data/Pizza.json";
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

  // 주문 상품의 카테고리를 판별하기 위한 ID 집합.
  const pizzaIds = new Set(
    menuData.items.flatMap((pizza) =>
      pizza.variants.map((variant) => variant.id),
    ),
  );

  const sideIds = new Set(menuData.sides.map((side) => side.id));
  const drinkIds = new Set(menuData.drinks.map((drink) => drink.id));

  // 피자 옵션 ID를 key, 브랜드 이름을 value로 저장.
  const pizzaBrands = new Map<string, string>();

  for (const pizza of menuData.items) {
    for (const variant of pizza.variants) {
      pizzaBrands.set(variant.id, pizza.brand);
    }
  }

  const koreanDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  for (const order of orderData.orders) {
    if (order.status !== "PAID") continue;

    const date = koreanDate.format(new Date(order.ordered_at));
    const row = daily.get(date) ?? {
      date,
      count: 0,
      sales: 0,
      pizza: 0,
      side: 0,
      drink: 0,
      brandCounts: {},
    };
    row.count += 1;
    row.sales += order.total_price - order.delivery_fee;
    // 상품별 판매 수량 집계
    // 주문에 포함된 상품을 하나씩 꺼내 item에 저장.
    for (const item of order.items) {
      if (pizzaIds.has(item.variant_id)) {
        row.pizza += item.quantity;

        // 주문 상품 ID로 브랜드 검색 후 판매 수량 누적.
        const brand = pizzaBrands.get(item.variant_id);

        if (brand) {
          row.brandCounts[brand] =
            (row.brandCounts[brand] ?? 0) + item.quantity;
        }
      } else if (sideIds.has(item.variant_id)) {
        row.side += item.quantity;
      } else if (drinkIds.has(item.variant_id)) {
        row.drink += item.quantity;
      }
    }
    daily.set(date, row);
  }

  console.table(Array.from(daily.values()));
  return <StatisticsView daily={Array.from(daily.values())} />;
}
