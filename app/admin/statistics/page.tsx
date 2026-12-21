import orderData from "../../../data/fitza-demo-orders-500.json";
import StatisticsView from "./statistics-view";

export default function AdminStatisticsPage() {
  const daily = new Map<
    string,
    { date: string; count: number; sales: number }
  >();
  const koreanDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  for (const order of orderData.orders) {
    if (order.status !== "PAID") continue;

    const date = koreanDate.format(new Date(order.ordered_at));
    const row = daily.get(date) ?? { date, count: 0, sales: 0 };
    row.count += 1;
    row.sales += order.total_price - order.delivery_fee;
    daily.set(date, row);
  }

  return <StatisticsView daily={Array.from(daily.values())} />;
}
