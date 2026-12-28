import type { BadgeRule } from "@/lib/types";

type Nutrition = { kcal: number; protein_g: number };

// 한 판 영양을 1조각(8조각 기준)으로 바꿔 기준에 맞는 배지만 고르기
export function getMatchedBadges(whole: Nutrition, rules: BadgeRule[]) {
  return rules.filter((rule) => {
    const value = whole[rule.nutrient] / 8;
    const threshold = Number(rule.threshold);
    return rule.comparison === "<=" ? value <= threshold : value >= threshold;
  });
}
