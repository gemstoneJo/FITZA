import pizzaData from "@/data/Pizza.json";
import type { CartItem } from "@/app/types/cart";

type Nutrition = {
  kcal: number;
  carbs_g: number;
  protein_g: number;
  fat_g: number;
  sugar_g: number;
  saturated_fat_g: number;
  sodium_mg: number;
};

type Total = Nutrition & { weight: number };

// 음식 하나의 영양성분을 개수만큼 합계에 더하기
function addFood(total: Total, food: Nutrition, weight: number, count: number) {
  total.weight += weight * count;
  total.kcal += food.kcal * count;
  total.carbs_g += food.carbs_g * count;
  total.protein_g += food.protein_g * count;
  total.fat_g += food.fat_g * count;
  total.sugar_g += food.sugar_g * count;
  total.saturated_fat_g += food.saturated_fat_g * count;
  total.sodium_mg += food.sodium_mg * count;
}

// 장바구니 전체 영양성분 (피자 + 토핑 + 사이드 + 음료)
export function getCartNutrition(items: CartItem[]) {
  const total: Total = {
    weight: 0,
    kcal: 0,
    carbs_g: 0,
    protein_g: 0,
    fat_g: 0,
    sugar_g: 0,
    saturated_fat_g: 0,
    sodium_mg: 0,
  };

  for (const item of items) {
    // 피자: 판 수만큼
    const pizza = pizzaData.items.find((p) => p.id === item.pizzaId);
    const variant = pizza?.variants.find((v) => v.id === item.variantId);

    if (variant) {
      addFood(total, variant.whole, variant.total_weight_g, item.pizzaQuantity);
    }

    // 토핑: 한 판에 올린 개수 × 판 수
    for (const topping of pizzaData.toppings) {
      const count = (item.toppings?.[topping.id] ?? 0) * item.pizzaQuantity;

      addFood(total, topping.per_addition, topping.weight_g, count);
    }

    // 사이드: 담은 개수만큼
    for (const side of pizzaData.sides) {
      const count = item.sides?.[side.id] ?? 0;

      addFood(total, side.whole, side.total_weight_g, count);
    }

    // 음료: 담은 개수만큼 (무게는 ml라서 제외)
    for (const drink of pizzaData.drinks) {
      const count = item.drinks?.[drink.id] ?? 0;

      addFood(total, drink.whole, 0, count);
    }
  }

  return total;
}
