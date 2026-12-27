import pizzaData from "@/data/Pizza.json";

const BRANDS = ["도미노피자", "노모어피자", "피자스쿨"];

// 숫자 여러 개의 평균
function average(values: number[]) {
  let sum = 0;
  for (const value of values) {
    sum += value;
  }
  return sum / values.length;
}

// 브랜드별 100g당 평균 영양성분
export function getBrandNutrition() {
  return BRANDS.map((brand) => {
    const pizzas = pizzaData.items.filter((item) => item.brand === brand);

    // 피자마다 기본 옵션의 100g당 영양성분 꺼내기
    const list = pizzas.map((pizza) => {
      const variant = pizza.variants.find(
        (v) => v.id === pizza.default_variant_id,
      );
      return (variant ?? pizza.variants[0]).per_100g;
    });

    return {
      brand,
      count: pizzas.length,
      kcal: average(list.map((n) => n.kcal)),
      carbs_g: average(list.map((n) => n.carbs_g)),
      protein_g: average(list.map((n) => n.protein_g)),
      fat_g: average(list.map((n) => n.fat_g)),
      saturated_fat_g: average(list.map((n) => n.saturated_fat_g)),
      sugar_g: average(list.map((n) => n.sugar_g)),
      sodium_mg: average(list.map((n) => n.sodium_mg)),
    };
  });
}
