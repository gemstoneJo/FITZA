import type { PoolClient } from "pg";

type CanceledItem = {
  pizza_id: string | null;
  quantity: number;
  sides: { [id: string]: number } | null;
  drinks: { [id: string]: number } | null;
};

// 취소한 주문의 수량만큼 재고 되돌리기
export async function restoreStock(client: PoolClient, order_id: string) {
  const { rows } = await client.query<CanceledItem>(
    `SELECT pizza_id, quantity, sides, drinks
     FROM order_items
     WHERE order_id = $1`,
    [order_id],
  );

  // 상품 id별로 되돌릴 수량 더하기
  const counts: { [id: string]: number } = {};
  for (const item of rows) {
    // 시연용 주문은 재고를 줄인 적이 없어서 건너뜀
    if (!item.pizza_id) continue;

    const extras = { ...item.sides, ...item.drinks };
    counts[item.pizza_id] = (counts[item.pizza_id] ?? 0) + item.quantity;
    for (const id in extras) {
      counts[id] = (counts[id] ?? 0) + extras[id];
    }
  }

  // 주문할 때와 같은 순서로 재고 수정
  for (const id of Object.keys(counts).sort()) {
    await client.query(
      `UPDATE menus SET stock = stock + $1 WHERE menu_id = $2`,
      [counts[id], id],
    );
  }
}
