import pizzaData from "@/data/Pizza.json";

const allOptions = [
  ...pizzaData.toppings,
  ...pizzaData.sides,
  ...pizzaData.drinks,
];

// { 번호: 개수 }를 "베이컨 1개, 치즈 토핑 2개"로 바꾸기
export function getOptionText(options: Record<string, number>): string {
  return Object.entries(options)
    .map(([id, quantity]) => {
      const option = allOptions.find((item) => item.id === id);
      return `${option?.name ?? id} ${quantity}개`;
    })
    .join(", ");
}
