
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import pizzaData from "../../data/Pizza.json";
import { getCart, saveCart } from "../../lib/cart";
import {
  getMemberCart,
  removeMemberCart,
  clearMemberCart,
  updateMemberCartQuantity,
} from "./actions";
import { getPizzaStocks } from "./inventory-actions";
import type { CartItem } from "../types/cart";
import Image from "next/image";
import { getCartNutrition } from "@/lib/cartNutrition";
import { getDailyGoal, type DailyGoal } from "./goalActions";

type Pizza = (typeof pizzaData.items)[number];

type Nutrition = {
  kcal: number;
  carbs_g: number;
  protein_g: number;
  fat_g: number;
  sodium_mg: number;
  sugar_g: number;
  saturated_fat_g: number;
};

type NutritionRow = {
  label: string;
  key: keyof Nutrition | "weight";
  unit: string;
  daily: number | null;
};

const NUTRITION_ROWS: NutritionRow[] = [
  { label: "총중량", key: "weight", unit: "g", daily: null },
  { label: "열량", key: "kcal", unit: "kcal", daily: 2000 },
  { label: "탄수화물", key: "carbs_g", unit: "g", daily: 324 },
  { label: "단백질", key: "protein_g", unit: "g", daily: 100 },
  { label: "총지방", key: "fat_g", unit: "g", daily: 54 },
  { label: "당류", key: "sugar_g", unit: "g", daily: 100 },
  { label: "포화지방", key: "saturated_fat_g", unit: "g", daily: 15 },
  { label: "나트륨", key: "sodium_mg", unit: "mg", daily: 2000 },
];

type SelectedOption = {
  name: string;
  quantity: number;
  price: number;
};

export default function CartPage() {
  const router = useRouter();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCartIds, setSelectedCartIds] = useState<string[]>([]);
  const [people, setPeople] = useState(2);
  const [customPeople, setCustomPeople] = useState("2");
  const [nutritionBasis, setNutritionBasis] = useState<"general" | "personal">(
    "general",
  );

  // 인바디로 계산한 하루 목표
  const [goal, setGoal] = useState<DailyGoal | null>(null);

  // 회원 장바구니 여부 및 로딩 상태
  const [isMemberCart, setIsMemberCart] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  const [pizzaStocks, setPizzaStocks] = useState<Record<string, number>>({});
  const [stockLoadError, setStockLoadError] = useState(false);

  // 장바구니 불러오기
  useEffect(() => {
    async function loadCart() {
      try {
        const memberCart = await getMemberCart();

        let loadedCart: CartItem[];

        if (memberCart !== null) {
          setIsMemberCart(true);
          loadedCart = memberCart.cart;
        } else {
          loadedCart = getCart();
          setIsMemberCart(false);
        }

        setCart(loadedCart);
        setSelectedCartIds(loadedCart.map((item) => item.cartId));

        if (loadedCart.length > 0) {
          const pizzaIds = loadedCart.map((item) => item.pizzaId);
          const stocks = await getPizzaStocks(pizzaIds);

          const stockMap: Record<string, number> = {};

          stocks.forEach((item) => {
            stockMap[item.menuId] = item.stock;
          });

          setPizzaStocks(stockMap);
        }
      } catch (error) {
        console.error("장바구니 또는 재고 조회 실패:", error);
        setStockLoadError(true);
        window.alert(
          "장바구니 또는 재고 정보를 불러오지 못했습니다. 새로고침해 주세요.",
        );
      } finally {
        setIsLoading(false);
      }
    }

    loadCart();
  }, []);

  // 개인 맞춤을 누르면 하루 목표 불러오기
  async function handlePersonalBasis() {
    setNutritionBasis("personal");

    try {
      setGoal(await getDailyGoal());
    } catch (error) {
      console.error("하루 목표 조회 실패:", error);
    }
  }

  // 메인 홈페이지로 이동
  function handleGoBack() {
    router.push("/");
  }

  function updateCart(updatedCart: CartItem[]) {
    setCart(updatedCart);

    if (!isMemberCart) {
      saveCart(updatedCart);
    }

    setSelectedCartIds((previous) =>
      previous.filter((id) => updatedCart.some((item) => item.cartId === id)),
    );
  }

  function handleSelectItem(cartId: string) {
    setSelectedCartIds((previous) =>
      previous.includes(cartId)
        ? previous.filter((id) => id !== cartId)
        : [...previous, cartId],
    );
  }

  function handleSelectAll() {
    if (selectedCartIds.length === cart.length) {
      setSelectedCartIds([]);
    } else {
      setSelectedCartIds(cart.map((item) => item.cartId));
    }
  }

  // 상품 수량 변경
  async function handleQuantityChange(cartId: string, change: number) {
    if (isUpdating) return;

    const currentItem = cart.find((item) => item.cartId === cartId);

    if (!currentItem) return;

    const currentQuantity = currentItem.pizzaQuantity;
    const nextQuantity = Math.max(1, currentQuantity + change);

    if (nextQuantity === currentQuantity) return;

    if (change > 0) {
      if (stockLoadError) {
        window.alert("재고 정보를 확인할 수 없어 수량을 변경할 수 없습니다.");
        return;
      }

      const currentStock = pizzaStocks[currentItem.pizzaId];

      if (currentStock === undefined) {
        window.alert("상품 재고 정보를 찾을 수 없습니다.");
        return;
      }

      if (nextQuantity > currentStock) {
        window.alert(`현재 상품 재고는 ${currentStock}개입니다.`);
        return;
      }
    }

    const nextTotalPrice =
      currentItem.totalPrice +
      currentItem.unitPrice * (nextQuantity - currentQuantity);

    setIsUpdating(true);

    try {
      if (isMemberCart) {
        const success = await updateMemberCartQuantity(
          cartId,
          nextQuantity,
          nextTotalPrice,
        );

        if (!success) {
          window.alert("수량 변경에 실패했습니다.");
          return;
        }
      }

      const updatedCart = cart.map((item) =>
        item.cartId === cartId
          ? {
              ...item,
              pizzaQuantity: nextQuantity,
              totalPrice: nextTotalPrice,
            }
          : item,
      );

      updateCart(updatedCart);

      window.dispatchEvent(new Event("cart-updated"));
    } catch (error) {
      console.error("장바구니 수량 변경 실패:", error);
      window.alert("수량 변경 중 오류가 발생했습니다.");
    } finally {
      setIsUpdating(false);
    }
  }

  // 상품 삭제
  async function handleRemove(cartId: string) {
    if (isUpdating) return;

    setIsUpdating(true);

    try {
      if (isMemberCart) {
        const success = await removeMemberCart(cartId);

        if (!success) {
          window.alert("상품 삭제에 실패했습니다. 다시 시도해 주세요.");
          return;
        }
      }

      const updatedCart = cart.filter((item) => item.cartId !== cartId);
      updateCart(updatedCart);

      window.dispatchEvent(new Event("cart-updated"));
    } catch (error) {
      console.error("장바구니 상품 삭제 실패:", error);
      window.alert("상품 삭제 중 오류가 발생했습니다.");
    } finally {
      setIsUpdating(false);
    }
  }

  // 장바구니 전체 비우기
  async function handleClearCart() {
    if (isUpdating) return;
    if (!window.confirm("장바구니를 모두 비우시겠어요?")) return;

    setIsUpdating(true);

    try {
      if (isMemberCart) {
        const success = await clearMemberCart();

        if (!success) {
          window.alert("장바구니 비우기에 실패했습니다.");
          return;
        }
      }

      updateCart([]);

      window.dispatchEvent(new Event("cart-updated"));
    } catch (error) {
      console.error("장바구니 비우기 실패:", error);
      window.alert("장바구니를 비우는 중 오류가 발생했습니다.");
    } finally {
      setIsUpdating(false);
    }
  }

  // 주문서로 이동
  function handleOrder() {
    if (selectedCart.length === 0) {
      window.alert("주문할 상품을 선택해 주세요.");
      return;
    }

    if (stockLoadError) {
      window.alert("재고 정보를 확인할 수 없습니다. 새로고침해 주세요.");
      return;
    }

    for (const item of selectedCart) {
      const stock = pizzaStocks[item.pizzaId];

      if (stock === undefined || item.pizzaQuantity > stock) {
        window.alert(
          `${item.pizzaId} 상품의 재고가 부족합니다. 장바구니를 확인해 주세요.`,
        );
        return;
      }
    }

    try {
      sessionStorage.setItem("fitza-checkout", JSON.stringify(selectedCart));
      sessionStorage.setItem("fitza-checkout-people", String(people));

      router.push("/checkout");
    } catch (error) {
      console.error("주문 상품 전달 실패:", error);
      window.alert("주문 정보를 전달하지 못했습니다. 다시 시도해 주세요.");
    }
  }

  // 인원 선택
  function handlePeopleChange(value: number) {
    const nextPeople = Math.max(1, Math.min(99, value));
    setPeople(nextPeople);
    setCustomPeople(String(nextPeople));
  }

  // 직접 입력한 인원 적용
  function handleCustomPeopleChange(value: string) {
    setCustomPeople(value);

    const parsed = Number(value);

    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 99) {
      setPeople(parsed);
    }
  }

  function formatPrice(price: number) {
    return `${Math.round(price).toLocaleString("ko-KR")}원`;
  }

  // 영양정보 소수점 반올림
  function formatNumber(value: number) {
    return Math.round(value).toLocaleString("ko-KR");
  }

  // 추가 옵션 이름 찾기
  function getOptionNames(
    selectedOptions: Record<string, number>,
    options: { id: string; name: string; price: number }[],
  ): SelectedOption[] {
    return Object.entries(selectedOptions)
      .filter(([, quantity]) => quantity > 0)
      .map(([id, quantity]) => {
        const option = options.find((item) => item.id === id);

        if (!option) return null;

        return {
          name: option.name,
          quantity,
          price: option.price,
        };
      })
      .filter((option): option is SelectedOption => option !== null);
  }

  const selectedCart = cart.filter((item) =>
    selectedCartIds.includes(item.cartId),
  );

  const isAllSelected =
    cart.length > 0 && selectedCartIds.length === cart.length;

  const totalPrice = selectedCart.reduce(
    (total, item) => total + item.totalPrice,
    0,
  );

  const deliveryFee = 0;
  const finalPrice = totalPrice + deliveryFee;

  const pricePerPerson = Math.ceil(finalPrice / people);

  const totalNutrition = getCartNutrition(selectedCart);

  const perPersonNutrition = {
    weight: totalNutrition.weight / people,
    kcal: totalNutrition.kcal / people,
    carbs_g: totalNutrition.carbs_g / people,
    protein_g: totalNutrition.protein_g / people,
    fat_g: totalNutrition.fat_g / people,
    sugar_g: totalNutrition.sugar_g / people,
    saturated_fat_g: totalNutrition.saturated_fat_g / people,
    sodium_mg: totalNutrition.sodium_mg / people,
  };

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-gray-500">장바구니를 불러오는 중입니다...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl bg-white px-4 py-10 text-black">
      <button
        type="button"
        onClick={handleGoBack}
        className="mb-6 inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm transition hover:bg-gray-100"
      >
        <span aria-hidden="true">←</span>
        뒤로 가기
      </button>

      <div className="mb-8">
        <p className="mb-2 text-sm text-gray-500">화면: 장바구니</p>
        <h1 className="text-3xl font-bold">장바구니</h1>
        <p className="mt-3 text-sm text-gray-500">
          같은 메뉴라도 옵션이 다르면 다른 줄로 담겨요 · 수량을 바꾸면 금액과
          영양정보가 함께 바뀌어요
        </p>
      </div>

      {cart.length === 0 ? (
        <section className="rounded-xl border border-gray-200 bg-white py-24 text-center">
          <h2 className="text-xl font-bold">장바구니가 비어 있습니다.</h2>
          <p className="mt-3 text-sm text-gray-500">
            마음에 드는 피자를 장바구니에 담아 보세요.
          </p>

          <Link
            href="/"
            className="mt-6 inline-block rounded-lg bg-gray-900 px-6 py-3 font-bold text-white transition hover:bg-gray-700"
          >
            메인으로
          </Link>
        </section>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1.65fr_1fr]">
          <section>
            <div className="mb-4 flex items-center justify-between rounded-xl border border-gray-200 p-4">
              <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={handleSelectAll}
                  className="h-4 w-4 accent-orange-500"
                />
                전체 선택
              </label>

              <span className="text-sm text-gray-500">
                {selectedCartIds.length} / {cart.length}개 선택
              </span>
            </div>

            <div className="space-y-4">
              {cart.map((item) => {
                const pizza = pizzaData.items.find(
                  (pizza) => pizza.id === item.pizzaId,
                ) as Pizza | undefined;

                const variant = pizza?.variants.find(
                  (variant) => variant.id === item.variantId,
                );

                const selectedToppings = getOptionNames(
                  item.toppings,
                  pizzaData.toppings,
                );

                const selectedSides = getOptionNames(
                  item.sides,
                  pizzaData.sides,
                );

                const selectedDrinks = getOptionNames(
                  item.drinks,
                  pizzaData.drinks,
                );

                const isSelected = selectedCartIds.includes(item.cartId);
                const currentStock = pizzaStocks[item.pizzaId];
                const stockUnknown =
                  currentStock === undefined || stockLoadError;
                const stockExceeded =
                  currentStock !== undefined &&
                  item.pizzaQuantity > currentStock;

                return (
                  <article
                    key={item.cartId}
                    className={`rounded-xl border bg-white p-5 transition ${
                      isSelected
                        ? "border-orange-400"
                        : "border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectItem(item.cartId)}
                          aria-label={`${pizza?.name ?? "상품"} 선택`}
                          className="h-5 w-5 shrink-0 accent-orange-500"
                        />

                        <div className="flex h-28 w-full shrink-0 items-center justify-center rounded-lg bg-gray-100 text-sm text-gray-400 sm:w-32">
                          {pizza?.image_url?.trim() ? (
                            <Image
                              src={pizza.image_url}
                              alt={pizza.name}
                              width={128}
                              height={128}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            "사진 없음"
                          )}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-gray-500">
                          {pizza?.brand ?? "브랜드 정보 없음"}
                        </p>

                        <h2 className="mt-1 text-lg font-bold">
                          {pizza?.name ?? "상품 정보 없음"}
                        </h2>

                        <p className="mt-2 text-sm text-gray-600">
                          {variant
                            ? `${variant.size} · ${variant.option}`
                            : "옵션 정보 없음"}
                        </p>

                        <p
                          className={`mt-2 text-xs font-semibold ${
                            stockExceeded || currentStock === 0
                              ? "text-red-600"
                              : "text-green-700"
                          }`}
                        >
                          {stockUnknown
                            ? "재고 확인 필요"
                            : stockExceeded
                              ? `재고 부족 · 현재 ${currentStock}개`
                              : currentStock === 0
                                ? "품절"
                                : `현재 재고 ${currentStock}개`}
                        </p>

                        {selectedToppings.map((option) => (
                          <p
                            key={option.name}
                            className="mt-1 text-sm text-gray-500"
                          >
                            {option.name} {option.quantity}회 (
                            {formatPrice(option.price * option.quantity)})
                          </p>
                        ))}

                        {selectedSides.map((option) => (
                          <p
                            key={option.name}
                            className="mt-1 text-sm text-gray-500"
                          >
                            사이드: {option.name} × {option.quantity}
                          </p>
                        ))}

                        {selectedDrinks.map((option) => (
                          <p
                            key={option.name}
                            className="mt-1 text-sm text-gray-500"
                          >
                            음료: {option.name} × {option.quantity}
                          </p>
                        ))}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-3 sm:flex-col sm:items-end">
                        <div className="flex items-center overflow-hidden rounded-lg border border-gray-300">
                          <button
                            type="button"
                            onClick={() =>
                              handleQuantityChange(item.cartId, -1)
                            }
                            disabled={item.pizzaQuantity <= 1 || isUpdating}
                            className="px-3 py-2 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            -
                          </button>

                          <span className="min-w-9 text-center text-sm font-bold">
                            {item.pizzaQuantity}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleQuantityChange(item.cartId, 1)}
                            disabled={
                              isUpdating ||
                              stockUnknown ||
                              currentStock === 0 ||
                              item.pizzaQuantity >= (currentStock ?? 0)
                            }
                            className="px-3 py-2 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            +
                          </button>
                        </div>

                        <p className="font-bold text-orange-600">
                          {formatPrice(item.totalPrice)}
                        </p>

                        <button
                          type="button"
                          onClick={() => handleRemove(item.cartId)}
                          disabled={isUpdating}
                          className="text-sm text-gray-500 underline transition hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleClearCart}
              disabled={isUpdating}
              className="mt-5 rounded-lg border border-gray-300 bg-white px-5 py-2 text-sm transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              장바구니 비우기
            </button>

            {/* 함께 먹는 인원 */}
            <section className="mt-10">
              <h2 className="text-lg font-bold">몇 명이 함께 드시나요?</h2>

              <div className="mt-4 flex flex-wrap gap-2">
                {[1, 2, 3, 4].map((number) => (
                  <button
                    key={number}
                    type="button"
                    onClick={() => handlePeopleChange(number)}
                    className={`rounded-lg border px-5 py-2 text-sm transition ${
                      people === number
                        ? "border-orange-500 bg-orange-500 text-white"
                        : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    {number}명
                  </button>
                ))}

                <label className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm">
                  직접 입력
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={customPeople}
                    onChange={(event) =>
                      handleCustomPeopleChange(event.target.value)
                    }
                    className="w-12 border-b border-gray-300 text-center outline-none focus:border-orange-500"
                  />
                  명
                </label>
              </div>

              <div className="mt-5">
                <p className="text-sm text-gray-500">1인당 예상 금액</p>
                <p className="mt-1 text-2xl font-bold text-orange-600">
                  {formatPrice(pricePerPerson)}
                </p>
                <p className="mt-2 text-xs text-gray-500">
                  선택한 상품을 기준으로 계산해요.
                </p>
              </div>
            </section>
          </section>

          {/* 오른쪽: 영양정보와 결제 금액 */}
          <aside className="h-fit rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">주문 영양정보</h2>

              <div className="flex overflow-hidden rounded-lg border border-gray-300 text-xs">
                <button
                  type="button"
                  onClick={() => setNutritionBasis("general")}
                  className={`px-3 py-2 transition ${
                    nutritionBasis === "general"
                      ? "bg-gray-900 text-white"
                      : "bg-white text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  일반 기준
                </button>

                <button
                  type="button"
                  onClick={handlePersonalBasis}
                  className={`px-3 py-2 transition ${
                    nutritionBasis === "personal"
                      ? "bg-gray-900 text-white"
                      : "bg-white text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  개인 맞춤
                </button>
              </div>
            </div>

            {nutritionBasis === "personal" && (
              <p className="mt-3 rounded-lg bg-gray-50 p-3 text-xs leading-5 text-gray-600">
                {goal
                  ? `인바디로 계산한 하루 목표: 열량 ${formatNumber(goal.kcal)}kcal, 단백질 ${goal.protein_g}g. 가벼운 활동 기준의 참고용 수치이고, 나머지 항목은 일반 기준이에요.`
                  : "개인 맞춤 영양정보는 로그인 및 인바디 정보 등록 후 이용할 수 있어요. 현재는 일반 기준으로 표시합니다."}
              </p>
            )}

            <p className="mt-3 text-xs text-gray-500">
              {people}명이 똑같이 나눠 먹는 경우
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[330px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 px-2 py-3">항목</th>
                    <th className="border border-gray-300 px-2 py-3">
                      주문 전체
                    </th>
                    <th className="border border-gray-300 px-2 py-3">
                      1인당 예상
                    </th>
                    <th className="border border-gray-300 px-2 py-3">
                      1인당 / 하루 기준
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {NUTRITION_ROWS.map((row) => {
                    const wholeValue =
                      totalNutrition[row.key as keyof typeof totalNutrition];

                    const personValue =
                      perPersonNutrition[
                        row.key as keyof typeof perPersonNutrition
                      ];

                    // 개인 맞춤이면 열량과 단백질만 내 목표로 바꾸기
                    let daily = row.daily;
                    if (nutritionBasis === "personal" && goal) {
                      if (row.key === "kcal") daily = goal.kcal;
                      if (row.key === "protein_g") daily = goal.protein_g;
                    }

                    const percent = daily
                      ? Math.round((personValue / daily) * 100)
                      : null;

                    return (
                      <tr key={row.key} className="hover:bg-gray-50">
                        <th className="border border-gray-300 bg-gray-50 px-2 py-3 font-medium">
                          {row.label}
                        </th>

                        <td className="border border-gray-300 px-2 py-3">
                          {formatNumber(wholeValue)} {row.unit}
                        </td>

                        <td className="border border-gray-300 px-2 py-3">
                          {formatNumber(personValue)} {row.unit}
                        </td>

                        <td className="border border-gray-300 px-2 py-3">
                          {row.daily === null
                            ? "-"
                            : percent === null
                              ? "-"
                              : `${percent}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs leading-5 text-gray-500">
              세로선 = 하루 기준 100% · {people}명 균등 분배 기준
              <br />
              토핑·사이드·음료까지 더한 값입니다. 음료는 총중량에서 빠져
              있습니다.
            </p>

            {/* 결제 금액 */}
            <div className="mt-8 space-y-4 border-t border-gray-200 pt-5">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">선택 상품 합계</span>
                <span className="font-medium">{formatPrice(totalPrice)}</span>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-gray-600">배송비</span>
                <span className="font-medium">{formatPrice(deliveryFee)}</span>
              </div>

              <div className="flex justify-between border-t border-gray-200 pt-4">
                <span className="font-bold">총 결제 금액</span>
                <span className="text-xl font-bold text-orange-600">
                  {formatPrice(finalPrice)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleOrder}
                disabled={
                  selectedCart.length === 0 ||
                  stockLoadError ||
                  selectedCart.some(
                    (item) =>
                      pizzaStocks[item.pizzaId] === undefined ||
                      item.pizzaQuantity > pizzaStocks[item.pizzaId],
                  )
                }
                className="w-full rounded-lg bg-gray-900 px-4 py-4 font-bold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                선택 상품 {selectedCart.length}개 주문하기
              </button>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
