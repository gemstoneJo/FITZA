"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import pizzaData from "../../../data/Pizza.json";

type Pizza = (typeof pizzaData.items)[number];

type Nutrition = {
  kcal: number;
  protein_g: number;
  saturated_fat_g: number;
  sodium_mg: number;
  sugar_g: number;
};

type SelectedItem = {
  id: string;
  quantity: number;
};

type Basis = "slice" | "whole" | "order";

const numberFormat = (value: number) =>
  Math.round(value).toLocaleString("ko-KR");

const emptyNutrition = (): Nutrition => ({
  kcal: 0,
  protein_g: 0,
  saturated_fat_g: 0,
  sodium_mg: 0,
  sugar_g: 0,
});

function addNutrition(target: Nutrition, source: Nutrition, quantity = 1) {
  target.kcal += source.kcal * quantity;
  target.protein_g += source.protein_g * quantity;
  target.saturated_fat_g += source.saturated_fat_g * quantity;
  target.sodium_mg += source.sodium_mg * quantity;
  target.sugar_g += source.sugar_g * quantity;
}

function normalizeNutrition(value: {
  kcal: number;
  protein_g: number;
  saturated_fat_g: number;
  sodium_mg: number;
  sugar_g: number;
}): Nutrition {
  return {
    kcal: value.kcal,
    protein_g: value.protein_g,
    saturated_fat_g: value.saturated_fat_g,
    sodium_mg: value.sodium_mg,
    sugar_g: value.sugar_g,
  };
}

export default function PizzaDetail({ pizza }: { pizza: Pizza }) {
  const [variantId, setVariantId] = useState(pizza.default_variant_id);
  const [pizzaQuantity, setPizzaQuantity] = useState(1);
  const [basis, setBasis] = useState<Basis>("slice");

  const [selectedToppings, setSelectedToppings] = useState<
    Record<string, number>
  >({});

  const [selectedSides, setSelectedSides] = useState<Record<string, number>>(
    {},
  );

  const [selectedDrinks, setSelectedDrinks] = useState<
    Record<string, { variantId: string; quantity: number }>
  >({});

  const selectedVariant =
    pizza.variants.find((item) => item.id === variantId) ?? pizza.variants[0];

  const slices =
    Number(
      "source_total_slices" in selectedVariant
        ? selectedVariant.source_total_slices
        : 8,
    ) || 8;

  const availableToppings = pizzaData.toppings.filter(
    (item) => item.brand === pizza.brand && item.size === selectedVariant.size,
  );

  const availableSides = pizzaData.sides.filter(
    (item) => item.brand === pizza.brand,
  );

  const availableDrinks = pizzaData.drinks;

  const selectedToppingItems = availableToppings.filter(
    (item) => (selectedToppings[item.id] ?? 0) > 0,
  );

  const selectedSideItems = availableSides.filter(
    (item) => (selectedSides[item.id] ?? 0) > 0,
  );

  const selectedDrinkItems = availableDrinks
    .map((drink) => {
      const selected = selectedDrinks[drink.id];
      if (!selected || selected.quantity <= 0) return null;

      const variant = drink.variants.find(
        (item) => item.id === selected.variantId,
      );

      if (!variant) return null;

      return {
        drink,
        variant,
        quantity: selected.quantity,
      };
    })
    .filter((item) => item !== null);

  const toppingPrice = selectedToppingItems.reduce(
    (sum, item) => sum + item.price * (selectedToppings[item.id] ?? 0),
    0,
  );

  const toppingWeight = selectedToppingItems.reduce(
    (sum, item) => sum + item.weight_g * (selectedToppings[item.id] ?? 0),
    0,
  );

  const toppingNutrition = selectedToppingItems.reduce((sum, item) => {
    const quantity = selectedToppings[item.id] ?? 0;
    addNutrition(sum, normalizeNutrition(item.per_addition), quantity);
    return sum;
  }, emptyNutrition());

  const sidePrice = selectedSideItems.reduce(
    (sum, item) => sum + item.price * selectedSides[item.id],
    0,
  );

  const sideWeight = selectedSideItems.reduce(
    (sum, item) => sum + item.total_weight_g * selectedSides[item.id],
    0,
  );

  const sideNutrition = selectedSideItems.reduce((sum, item) => {
    addNutrition(sum, normalizeNutrition(item.whole), selectedSides[item.id]);
    return sum;
  }, emptyNutrition());

  const drinkPrice = selectedDrinkItems.reduce(
    (sum, item) => sum + item.variant.price * item.quantity,
    0,
  );

  const drinkWeight = selectedDrinkItems.reduce(
    (sum, item) => sum + item.variant.total_weight_g * item.quantity,
    0,
  );

  const drinkNutrition = selectedDrinkItems.reduce((sum, item) => {
    addNutrition(sum, normalizeNutrition(item.variant.whole), item.quantity);
    return sum;
  }, emptyNutrition());

  const pizzaNutrition = normalizeNutrition(selectedVariant.whole);

  const customizedPizzaNutrition = {
    ...pizzaNutrition,
    kcal: pizzaNutrition.kcal + toppingNutrition.kcal,
    protein_g: pizzaNutrition.protein_g + toppingNutrition.protein_g,
    saturated_fat_g:
      pizzaNutrition.saturated_fat_g + toppingNutrition.saturated_fat_g,
    sodium_mg: pizzaNutrition.sodium_mg + toppingNutrition.sodium_mg,
    sugar_g: pizzaNutrition.sugar_g + toppingNutrition.sugar_g,
  };

  const customizedWeight = selectedVariant.total_weight_g + toppingWeight;

  const wholePrice = selectedVariant.price + toppingPrice;

  const orderPrice = wholePrice * pizzaQuantity + sidePrice + drinkPrice;

  const orderWeight =
    customizedWeight * pizzaQuantity + sideWeight + drinkWeight;

  const orderNutrition = useMemo(() => {
    const result = emptyNutrition();

    addNutrition(result, customizedPizzaNutrition, pizzaQuantity);
    addNutrition(result, sideNutrition);
    addNutrition(result, drinkNutrition);

    return result;
  }, [
    customizedPizzaNutrition.kcal,
    customizedPizzaNutrition.protein_g,
    customizedPizzaNutrition.saturated_fat_g,
    customizedPizzaNutrition.sodium_mg,
    customizedPizzaNutrition.sugar_g,
    pizzaQuantity,
    sideNutrition,
    drinkNutrition,
  ]);

  const displayedNutrition =
    basis === "slice"
      ? {
          ...customizedPizzaNutrition,
          kcal: customizedPizzaNutrition.kcal / slices,
          protein_g: customizedPizzaNutrition.protein_g / slices,
          saturated_fat_g: customizedPizzaNutrition.saturated_fat_g / slices,
          sodium_mg: customizedPizzaNutrition.sodium_mg / slices,
          sugar_g: customizedPizzaNutrition.sugar_g / slices,
        }
      : basis === "whole"
        ? customizedPizzaNutrition
        : orderNutrition;

  const displayedWeight =
    basis === "slice"
      ? customizedWeight / slices
      : basis === "whole"
        ? customizedWeight
        : orderWeight;

  const displayedPrice = basis === "order" ? orderPrice : wholePrice;

  const nutritionRows = [
    {
      label: "열량",
      key: "kcal" as const,
      unit: "kcal",
      daily: 2000,
    },
    {
      label: "단백질",
      key: "protein_g" as const,
      unit: "g",
      daily: 55,
    },
    {
      label: "당류",
      key: "sugar_g" as const,
      unit: "g",
      daily: 100,
    },
    {
      label: "포화지방",
      key: "saturated_fat_g" as const,
      unit: "g",
      daily: 15,
    },
    {
      label: "나트륨",
      key: "sodium_mg" as const,
      unit: "mg",
      daily: 2000,
    },
  ];

  function changeTopping(id: string, change: number) {
    setSelectedToppings((previous) => {
      const next = { ...previous };
      const quantity = (next[id] ?? 0) + change;

      if (quantity <= 0) {
        delete next[id];
      } else {
        next[id] = quantity;
      }

      return next;
    });
  }

  function changeSide(id: string, change: number) {
    setSelectedSides((previous) => {
      const next = { ...previous };
      const quantity = (next[id] ?? 0) + change;

      if (quantity <= 0) {
        delete next[id];
      } else {
        next[id] = quantity;
      }

      return next;
    });
  }

  function changeDrink(id: string, variantId: string, change: number) {
    setSelectedDrinks((previous) => {
      const current = previous[id];
      const quantity = (current?.quantity ?? 0) + change;
      const next = { ...previous };

      if (quantity <= 0) {
        delete next[id];
      } else {
        next[id] = { variantId, quantity };
      }

      return next;
    });
  }

  if (!selectedVariant) {
    return <p className="p-10 text-black">피자 옵션을 찾을 수 없습니다.</p>;
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] px-4 py-8 text-black md:px-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/"
          className="mb-6 inline-block text-sm font-semibold text-black"
        >
          ← 메뉴 목록
        </Link>

        <header className="mb-8">
          <p className="text-sm font-bold text-orange-600">
            FITZA MENU BUILDER
          </p>
          <h1 className="mt-2 text-3xl font-black">메뉴 상세 + 피자 빌더</h1>
          <p className="mt-2 text-sm text-gray-700">
            원하는 옵션을 선택하고 변경되는 가격과 영양정보를 확인해 보세요.
          </p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          {/* 왼쪽: 피자 커스터마이징 */}
          <section className="space-y-5">
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex flex-col gap-5 sm:flex-row">
                <div className="flex aspect-square w-full items-center justify-center rounded-xl bg-gray-100 text-sm font-semibold text-gray-500 sm:w-48">
                  피자 이미지 준비 중
                </div>

                <div className="flex flex-1 flex-col justify-center">
                  <p className="text-sm font-bold text-orange-600">
                    {pizza.brand}
                  </p>
                  <h2 className="mt-2 text-2xl font-black">{pizza.name}</h2>
                  <p className="mt-2 text-sm text-gray-700">{pizza.category}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">
                      판매 데이터 연결
                    </span>
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold">
                      {selectedVariant.size}
                    </span>
                  </div>
                  <p className="mt-4 text-sm text-gray-600">
                    선택한 피자 기본 가격
                  </p>
                  <p className="text-2xl font-black">
                    {numberFormat(selectedVariant.price)}원
                  </p>
                </div>
              </div>
            </div>

            {/* 사이즈와 옵션 */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">사이즈 및 도우 · 엣지</h3>
              <p className="mb-4 mt-1 text-sm text-gray-600">
                실제 등록된 조합 중 하나를 선택해 주세요.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {pizza.variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setVariantId(variant.id)}
                    className={`rounded-xl border p-4 text-left ${
                      variant.id === selectedVariant.id
                        ? "border-orange-500 bg-orange-50 ring-1 ring-orange-500"
                        : "border-gray-200 bg-white hover:border-gray-400"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black">{variant.size}</span>
                      {variant.id === selectedVariant.id && (
                        <span className="text-xs font-bold text-orange-600">
                          선택됨
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm font-semibold">
                      {variant.option}
                    </p>
                    <p className="mt-3 text-lg font-black">
                      {numberFormat(variant.price)}원
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* 토핑 */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">토핑 추가</h3>
              <p className="mb-4 mt-1 text-sm text-gray-600">
                {pizza.brand} · {selectedVariant.size} 기준 토핑
              </p>

              {availableToppings.length === 0 ? (
                <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                  해당 브랜드와 사이즈에 등록된 토핑이 없습니다.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {availableToppings.map((topping) => {
                    const quantity = selectedToppings[topping.id] ?? 0;

                    return (
                      <div
                        key={topping.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-3"
                      >
                        <div>
                          <p className="font-bold">{topping.name}</p>
                          <p className="mt-1 text-sm text-gray-600">
                            +{numberFormat(topping.price)}원 ·{" "}
                            {topping.weight_g}g
                          </p>
                          {topping.nutrition_estimated && (
                            <p className="mt-1 text-xs text-orange-700">
                              영양값 추정치
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => changeTopping(topping.id, -1)}
                            className="h-8 w-8 rounded-full border font-bold"
                          >
                            −
                          </button>
                          <span className="w-4 text-center font-bold">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeTopping(topping.id, 1)}
                            className="h-8 w-8 rounded-full bg-black text-white font-bold"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 사이드 */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">사이드 추가</h3>
              <p className="mb-4 mt-1 text-sm text-gray-600">
                {pizza.brand} 사이드 메뉴
              </p>

              <div className="space-y-3">
                {availableSides.map((side) => {
                  const quantity = selectedSides[side.id] ?? 0;

                  return (
                    <div
                      key={side.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-3"
                    >
                      <div>
                        <p className="font-bold">{side.name}</p>
                        <p className="mt-1 text-sm text-gray-600">
                          {numberFormat(side.price)}원 · {side.total_weight_g}g
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => changeSide(side.id, -1)}
                          className="h-8 w-8 rounded-full border font-bold"
                        >
                          −
                        </button>
                        <span className="w-4 text-center font-bold">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeSide(side.id, 1)}
                          className="h-8 w-8 rounded-full bg-black text-white font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 음료 */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">음료 추가</h3>
              <div className="mt-4 space-y-3">
                {availableDrinks.map((drink) => {
                  const selected = selectedDrinks[drink.id];
                  const selectedDrinkVariant =
                    drink.variants.find(
                      (item) => item.id === selected?.variantId,
                    ) ?? drink.variants[0];

                  return (
                    <div
                      key={drink.id}
                      className="rounded-xl border border-gray-200 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-bold">{drink.name}</p>
                          <p className="text-sm text-gray-600">{drink.brand}</p>
                        </div>
                        <select
                          value={selectedDrinkVariant.id}
                          onChange={(event) => {
                            const quantity = selected?.quantity ?? 0;
                            if (quantity > 0) {
                              setSelectedDrinks((previous) => ({
                                ...previous,
                                [drink.id]: {
                                  variantId: event.target.value,
                                  quantity,
                                },
                              }));
                            }
                          }}
                          className="rounded-lg border border-gray-300 bg-white p-2 text-sm"
                        >
                          {drink.variants.map((variant) => (
                            <option key={variant.id} value={variant.id}>
                              {variant.size} · {numberFormat(variant.price)}원
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="mt-3 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            changeDrink(drink.id, selectedDrinkVariant.id, -1)
                          }
                          className="h-8 w-8 rounded-full border font-bold"
                        >
                          −
                        </button>
                        <span className="w-4 text-center font-bold">
                          {selected?.quantity ?? 0}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            changeDrink(drink.id, selectedDrinkVariant.id, 1)
                          }
                          className="h-8 w-8 rounded-full bg-black text-white font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 수량 및 주문 요약 */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">수량</h3>
              <div className="mt-3 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    setPizzaQuantity((quantity) => Math.max(1, quantity - 1))
                  }
                  className="h-10 w-10 rounded-full border text-lg font-bold"
                >
                  −
                </button>
                <span className="text-xl font-black">{pizzaQuantity}</span>
                <button
                  type="button"
                  onClick={() => setPizzaQuantity((quantity) => quantity + 1)}
                  className="h-10 w-10 rounded-full bg-black text-lg font-bold text-white"
                >
                  +
                </button>
                <span className="text-sm text-gray-600">
                  피자 1판은 {slices}조각 기준
                </span>
              </div>

              <div className="mt-5 rounded-xl bg-orange-50 p-4">
                <p className="font-bold">토핑 추가 전후</p>
                <p className="mt-2 text-sm">
                  한 판 중량: {numberFormat(selectedVariant.total_weight_g)}g
                  {" → "}
                  {numberFormat(customizedWeight)}g
                </p>
                <p className="mt-1 text-sm">
                  한 판 열량: {numberFormat(pizzaNutrition.kcal)} kcal
                  {" → "}
                  {numberFormat(customizedPizzaNutrition.kcal)} kcal
                </p>
                <p className="mt-1 text-sm">
                  토핑 추가 금액: +{numberFormat(toppingPrice)}원
                </p>
                <p className="mt-1 text-sm">
                  사이드·음료 포함 주문 중량: {numberFormat(orderWeight)}g
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t pt-5">
                <span className="font-bold">총 주문 금액</span>
                <strong className="text-2xl font-black">
                  {numberFormat(orderPrice)}원
                </strong>
              </div>
            </div>
          </section>

          {/* 오른쪽: 영양 분석 */}
          <aside className="space-y-5 lg:sticky lg:top-6">
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-orange-600">
                    NUTRITION ANALYSIS
                  </p>
                  <h2 className="mt-1 text-xl font-black">예상 영양성분</h2>
                </div>
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold">
                  일반 기준
                </span>
              </div>

              <div className="my-5 grid grid-cols-3 gap-2 rounded-xl bg-gray-100 p-1">
                {[
                  { value: "slice", label: "1조각" },
                  { value: "whole", label: "한 판" },
                  { value: "order", label: "전체 주문" },
                ].map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setBasis(item.value as Basis)}
                    className={`rounded-lg py-2 text-sm font-bold ${
                      basis === item.value
                        ? "bg-black text-white"
                        : "text-gray-700"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <p className="mb-4 text-xs leading-5 text-gray-600">
                {basis === "slice"
                  ? `한 조각 기준 · 한 판을 ${slices}조각으로 나눠 계산 · 사이드 제외`
                  : basis === "whole"
                    ? "피자 한 판과 추가 토핑 기준 · 사이드 제외"
                    : "피자 수량과 선택한 사이드·음료를 모두 합산"}
              </p>

              <div className="mb-5 rounded-xl bg-orange-50 p-4">
                <p className="text-sm font-bold text-gray-700">총 열량</p>
                <p className="mt-1 text-3xl font-black">
                  {numberFormat(displayedNutrition.kcal)}
                  <span className="ml-1 text-base">kcal</span>
                </p>
                <p className="mt-2 text-sm text-gray-700">
                  총중량 {numberFormat(displayedWeight)}g
                </p>
              </div>

              <div className="space-y-5">
                {nutritionRows.map((row) => {
                  const value = displayedNutrition[row.key];
                  const percentage = Math.min((value / row.daily) * 100, 100);

                  return (
                    <div key={row.key}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{row.label}</span>
                        <span className="text-sm font-bold">
                          {numberFormat(value)} {row.unit}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                        <div
                          className="h-full rounded-full bg-orange-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between text-xs text-gray-600">
                        <span>
                          하루 기준 {numberFormat(row.daily)} {row.unit}
                        </span>
                        <span>{Math.round((value / row.daily) * 100)}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 rounded-xl border border-dashed border-gray-300 p-4">
                <p className="font-bold">영양정보 안내</p>
                <p className="mt-2 text-xs leading-5 text-gray-600">
                  토핑의 영양정보는 데이터에 표시된 추정 여부를 따릅니다. 현재
                  데이터에 탄수화물과 총지방 정보가 없어 해당 항목은 계산하지
                  않습니다. 하루 기준은 와이어프레임의 일반 기준입니다.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">선택한 추가 메뉴</h3>

              {selectedToppingItems.length === 0 &&
              selectedSideItems.length === 0 &&
              selectedDrinkItems.length === 0 ? (
                <p className="mt-3 text-sm text-gray-600">
                  아직 추가한 토핑이나 사이드가 없습니다.
                </p>
              ) : (
                <div className="mt-3 space-y-3 text-sm">
                  {selectedToppingItems.map((item) => (
                    <div key={item.id} className="flex justify-between">
                      <span>
                        토핑 · {item.name} × {selectedToppings[item.id]}
                      </span>
                      <strong>
                        {numberFormat(item.price * selectedToppings[item.id])}원
                      </strong>
                    </div>
                  ))}
                  {selectedSideItems.map((item) => (
                    <div key={item.id} className="flex justify-between">
                      <span>
                        사이드 · {item.name} × {selectedSides[item.id]}
                      </span>
                      <strong>
                        {numberFormat(item.price * selectedSides[item.id])}원
                      </strong>
                    </div>
                  ))}
                  {selectedDrinkItems.map((item) => (
                    <div key={item.drink.id} className="flex justify-between">
                      <span>
                        음료 · {item.drink.name} {item.variant.size} ×{" "}
                        {item.quantity}
                      </span>
                      <strong>
                        {numberFormat(item.variant.price * item.quantity)}원
                      </strong>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5 border-t pt-4">
                <div className="flex justify-between">
                  <span className="font-bold">최종 결제 예상 금액</span>
                  <strong className="text-xl font-black">
                    {numberFormat(orderPrice)}원
                  </strong>
                </div>
                <p className="mt-2 text-xs text-gray-600">
                  현재 단계에서는 커스터마이징과 합계 계산까지 구현합니다.
                  장바구니 저장 및 로그인 연동은 다음 단계에서 연결합니다.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
