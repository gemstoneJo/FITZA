"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addMemberCart } from "../../cart/actions";
import { getSideDrinkInventory } from "../../checkout/actions";
import { getRecentStorageKey } from "../../../lib/recentlyViewed";
import { createClient } from "@/lib/supabase/client";
import type { CartItem } from "../../types/cart";
import type { SideDrinkInventory } from "../../checkout/actions";
import pizzaData from "../../../data/Pizza.json";
import Image from "next/image";
import { getDailyGoal, type DailyGoal } from "@/app/cart/goalActions";

type Pizza = (typeof pizzaData.items)[number];

type PizzaWithInventory = Pizza & {
  description?: string | null;
  status?: string | null;
  stock?: number | null;
};

type Nutrition = {
  kcal: number;
  carbs_g: number;
  protein_g: number;
  fat_g: number;
  saturated_fat_g: number;
  sodium_mg: number;
  sugar_g: number;
};

type Basis = "slice" | "whole" | "order";
type DialogType = "login" | "cart" | null;

const PENDING_CART_KEY = "fitza-pending-cart";

const numberFormat = (value: number) =>
  Math.round(value).toLocaleString("ko-KR");

const emptyNutrition = (): Nutrition => ({
  kcal: 0,
  carbs_g: 0,
  protein_g: 0,
  fat_g: 0,
  saturated_fat_g: 0,
  sodium_mg: 0,
  sugar_g: 0,
});

function addNutrition(target: Nutrition, source: Nutrition, quantity = 1) {
  target.kcal += source.kcal * quantity;
  target.carbs_g += source.carbs_g * quantity;
  target.protein_g += source.protein_g * quantity;
  target.fat_g += source.fat_g * quantity;
  target.saturated_fat_g += source.saturated_fat_g * quantity;
  target.sodium_mg += source.sodium_mg * quantity;
  target.sugar_g += source.sugar_g * quantity;
}

function normalizeNutrition(value: Nutrition): Nutrition {
  return {
    kcal: value.kcal,
    carbs_g: value.carbs_g,
    protein_g: value.protein_g,
    fat_g: value.fat_g,
    saturated_fat_g: value.saturated_fat_g,
    sodium_mg: value.sodium_mg,
    sugar_g: value.sugar_g,
  };
}

export default function PizzaDetail({ pizza }: { pizza: PizzaWithInventory }) {
  const router = useRouter();

  const [variantId, setVariantId] = useState(pizza.default_variant_id);
  const [pizzaQuantity, setPizzaQuantity] = useState(1);
  const [basis, setBasis] = useState<Basis>("slice");
  // 인바디 목표 (null이면 일반 기준)
  const [goal, setGoal] = useState<DailyGoal | null>(null);
  const [goalMessage, setGoalMessage] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [dialog, setDialog] = useState<DialogType>(null);

  const [selectedToppings, setSelectedToppings] = useState<
    Record<string, number>
  >({});

  const [selectedSides, setSelectedSides] = useState<Record<string, number>>(
    {},
  );

  const [selectedDrinks, setSelectedDrinks] = useState<Record<string, number>>(
    {},
  );

  // DB 사이드·음료 정보
  const [sideDrinkInventory, setSideDrinkInventory] = useState<
    Record<string, SideDrinkInventory>
  >({});

  const [isSideDrinkLoading, setIsSideDrinkLoading] = useState(true);
  const [sideDrinkError, setSideDrinkError] = useState("");

  // DB 사이드·음료 조회
  useEffect(() => {
    let active = true;

    async function loadSideDrinkInventory() {
      try {
        setIsSideDrinkLoading(true);
        setSideDrinkError("");

        const rows = await getSideDrinkInventory();

        if (!active) return;

        const inventoryMap: Record<string, SideDrinkInventory> = {};

        rows.forEach((row: SideDrinkInventory) => {
          inventoryMap[row.menuId] = row;
        });

        setSideDrinkInventory(inventoryMap);
      } catch (error) {
        console.error("사이드·음료 DB 조회 실패:", error);

        if (active) {
          setSideDrinkError("사이드 및 음료 정보를 불러오지 못했습니다.");
        }
      } finally {
        if (active) {
          setIsSideDrinkLoading(false);
        }
      }
    }

    void loadSideDrinkInventory();

    return () => {
      active = false;
    };
  }, []);

  // 피자 재고 및 판매 상태
  const stock = Math.max(0, Number(pizza.stock ?? 0));
  const isSelling = pizza.status === "판매 중";
  const isAvailable = isSelling && stock > 0;
  const isStockExceeded = pizzaQuantity > stock;

  // 최근 본 상품 저장
  useEffect(() => {
    let isMounted = true;

    async function saveRecentProduct() {
      try {
        const storageKey = await getRecentStorageKey();

        if (!isMounted || !storageKey) return;

        const maxRecent = 10;
        const saved = localStorage.getItem(storageKey);
        let recentIds: string[] = [];

        if (saved) {
          const parsed: unknown = JSON.parse(saved);

          if (Array.isArray(parsed)) {
            recentIds = parsed.filter(
              (id: unknown): id is string =>
                typeof id === "string" &&
                pizzaData.items.some((item: Pizza) => item.id === id),
            );
          }
        }

        const currentStorageKey = await getRecentStorageKey();

        if (!isMounted || currentStorageKey !== storageKey) return;

        const updatedIds = [
          pizza.id,
          ...recentIds.filter((id: string) => id !== pizza.id),
        ].slice(0, maxRecent);

        localStorage.setItem(storageKey, JSON.stringify(updatedIds));

        window.dispatchEvent(new Event("recently-viewed-updated"));
      } catch (error) {
        console.error("최근 본 상품 저장 실패:", error);
      }
    }

    void saveRecentProduct();

    return () => {
      isMounted = false;
    };
  }, [pizza.id]);

  // 다른 피자로 이동하면 옵션 초기화
  useEffect(() => {
    setVariantId(pizza.default_variant_id);
    setPizzaQuantity(1);
    setBasis("slice");
    setSelectedToppings({});
    setSelectedSides({});
    setSelectedDrinks({});
  }, [pizza.id, pizza.default_variant_id]);

  // 피자 재고보다 수량이 많아지면 자동 조정
  useEffect(() => {
    if (stock > 0 && pizzaQuantity > stock) {
      setPizzaQuantity(stock);
    }
  }, [stock, pizzaQuantity]);

  // 로그인 후 장바구니 자동 추가
  useEffect(() => {
    let isMounted = true;

    async function resumePendingCart() {
      const params = new URLSearchParams(window.location.search);

      if (params.get("resumeCart") !== "1") return;

      const saved = sessionStorage.getItem(PENDING_CART_KEY);

      if (!saved) return;

      sessionStorage.removeItem(PENDING_CART_KEY);

      try {
        const cartItem = JSON.parse(saved) as CartItem;

        const supabase = createClient();

        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (error) throw error;

        if (!session) {
          sessionStorage.setItem(PENDING_CART_KEY, saved);

          if (isMounted) {
            window.alert(
              "로그인 상태를 확인할 수 없습니다. 다시 로그인해 주세요.",
            );
          }
          return;
        }

        const result = await addMemberCart(cartItem);

        if (!isMounted) return;

        if (result === null) {
          sessionStorage.setItem(PENDING_CART_KEY, saved);
          window.alert("장바구니 인증에 실패했습니다. 다시 로그인해 주세요.");
          return;
        }

        window.dispatchEvent(new Event("cart-updated"));

        window.history.replaceState({}, "", window.location.pathname);

        setDialog("cart");
      } catch (error) {
        console.error("로그인 후 장바구니 자동 추가 실패:", error);

        if (isMounted) {
          sessionStorage.setItem(PENDING_CART_KEY, saved);
          window.alert("장바구니 자동 추가에 실패했습니다.");
        }
      }
    }

    void resumePendingCart();

    return () => {
      isMounted = false;
    };
  }, []);

  const selectedVariant =
    pizza.variants.find(
      (item: Pizza["variants"][number]) => item.id === variantId,
    ) ?? pizza.variants[0];

  if (!selectedVariant) {
    return <p className="p-10 text-black">피자 옵션을 찾을 수 없습니다.</p>;
  }

  const slices = 8;

  const availableToppings = pizzaData.toppings.filter(
    (item: (typeof pizzaData.toppings)[number]) => item.scope === "all_pizzas",
  );

  const availableSides = pizzaData.sides;
  const availableDrinks = pizzaData.drinks;

  const selectedToppingItems = availableToppings.filter(
    (item: (typeof pizzaData.toppings)[number]) =>
      (selectedToppings[item.id] ?? 0) > 0,
  );

  const selectedSideItems = availableSides.filter(
    (item: (typeof pizzaData.sides)[number]) =>
      (selectedSides[item.id] ?? 0) > 0,
  );

  const selectedDrinkItems = availableDrinks.flatMap(
    (drink: (typeof pizzaData.drinks)[number]) => {
      const quantity = selectedDrinks[drink.id] ?? 0;
      if (quantity <= 0) return [];
      return [{ drink, quantity }];
    },
  );

  // DB에 등록된 사이드·음료만 선택 가능
  function getOptionInventory(id: string) {
    return sideDrinkInventory[id];
  }

  function getOptionStock(id: string) {
    return Math.max(0, Number(getOptionInventory(id)?.stock ?? 0));
  }

  function isOptionAvailable(id: string) {
    const item = getOptionInventory(id);

    return (
      !isSideDrinkLoading &&
      !!item &&
      item.status === "판매 중" &&
      getOptionStock(id) > 0
    );
  }

  function getOptionPrice(id: string) {
    return Number(getOptionInventory(id)?.price ?? 0);
  }

  const toppingPrice = selectedToppingItems.reduce(
    (sum: number, item: (typeof pizzaData.toppings)[number]) =>
      sum + item.price * (selectedToppings[item.id] ?? 0),
    0,
  );

  const toppingWeight = selectedToppingItems.reduce(
    (sum: number, item: (typeof pizzaData.toppings)[number]) =>
      sum + item.weight_g * (selectedToppings[item.id] ?? 0),
    0,
  );

  const toppingNutrition = selectedToppingItems.reduce(
    (sum: Nutrition, item: (typeof pizzaData.toppings)[number]) => {
      const quantity = selectedToppings[item.id] ?? 0;
      addNutrition(sum, normalizeNutrition(item.per_addition), quantity);
      return sum;
    },
    emptyNutrition(),
  );

  // 사이드 가격은 DB 가격 사용
  const sidePrice = selectedSideItems.reduce(
    (sum: number, item: (typeof pizzaData.sides)[number]) =>
      sum + getOptionPrice(item.id) * selectedSides[item.id],
    0,
  );

  const sideWeight = selectedSideItems.reduce(
    (sum: number, item: (typeof pizzaData.sides)[number]) =>
      sum + item.total_weight_g * selectedSides[item.id],
    0,
  );

  const sideNutrition = selectedSideItems.reduce(
    (sum: Nutrition, item: (typeof pizzaData.sides)[number]) => {
      addNutrition(sum, normalizeNutrition(item.whole), selectedSides[item.id]);
      return sum;
    },
    emptyNutrition(),
  );

  // 음료 가격은 DB 가격 사용
  const drinkPrice = selectedDrinkItems.reduce(
    (
      sum: number,
      item: {
        drink: (typeof pizzaData.drinks)[number];
        quantity: number;
      },
    ) => sum + getOptionPrice(item.drink.id) * item.quantity,
    0,
  );

  const drinkVolume = selectedDrinkItems.reduce(
    (
      sum: number,
      item: {
        drink: (typeof pizzaData.drinks)[number];
        quantity: number;
      },
    ) => sum + item.drink.volume_ml * item.quantity,
    0,
  );

  const drinkNutrition = selectedDrinkItems.reduce(
    (
      sum: Nutrition,
      item: {
        drink: (typeof pizzaData.drinks)[number];
        quantity: number;
      },
    ) => {
      addNutrition(sum, normalizeNutrition(item.drink.whole), item.quantity);
      return sum;
    },
    emptyNutrition(),
  );

  const pizzaNutrition = normalizeNutrition(selectedVariant.whole);

  const customizedPizzaNutrition: Nutrition = {
    kcal: pizzaNutrition.kcal + toppingNutrition.kcal,
    carbs_g: pizzaNutrition.carbs_g + toppingNutrition.carbs_g,
    protein_g: pizzaNutrition.protein_g + toppingNutrition.protein_g,
    fat_g: pizzaNutrition.fat_g + toppingNutrition.fat_g,
    saturated_fat_g:
      pizzaNutrition.saturated_fat_g + toppingNutrition.saturated_fat_g,
    sodium_mg: pizzaNutrition.sodium_mg + toppingNutrition.sodium_mg,
    sugar_g: pizzaNutrition.sugar_g + toppingNutrition.sugar_g,
  };

  const customizedWeight = selectedVariant.total_weight_g + toppingWeight;
  const wholePrice = selectedVariant.price + toppingPrice;
  const orderPrice = wholePrice * pizzaQuantity + sidePrice + drinkPrice;
  const orderWeight = customizedWeight * pizzaQuantity + sideWeight;

  const orderNutrition = emptyNutrition();

  addNutrition(orderNutrition, customizedPizzaNutrition, pizzaQuantity);
  addNutrition(orderNutrition, sideNutrition);
  addNutrition(orderNutrition, drinkNutrition);

  const displayedNutrition =
    basis === "slice"
      ? {
          ...customizedPizzaNutrition,
          kcal: customizedPizzaNutrition.kcal / slices,
          carbs_g: customizedPizzaNutrition.carbs_g / slices,
          protein_g: customizedPizzaNutrition.protein_g / slices,
          fat_g: customizedPizzaNutrition.fat_g / slices,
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

  const nutritionRows = [
    {
      label: "열량",
      key: "kcal" as const,
      unit: "kcal",
      daily: goal?.kcal ?? 2000,
    },
    { label: "탄수화물", key: "carbs_g" as const, unit: "g", daily: 324 },
    {
      label: "단백질",
      key: "protein_g" as const,
      unit: "g",
      daily: goal?.protein_g ?? 55,
    },
    { label: "지방", key: "fat_g" as const, unit: "g", daily: 54 },
    { label: "당류", key: "sugar_g" as const, unit: "g", daily: 100 },
    {
      label: "포화지방",
      key: "saturated_fat_g" as const,
      unit: "g",
      daily: 15,
    },
    { label: "나트륨", key: "sodium_mg" as const, unit: "mg", daily: 2000 },
  ];

  // 인바디 기준 버튼을 누르면 내 목표 불러오기
  async function showPersonalGoal() {
    setGoalMessage("");
    try {
      const result = await getDailyGoal();
      if (!result) {
        setGoalMessage("로그인하고 인바디 정보가 있으면 볼 수 있어요.");
        return;
      }
      setGoal(result);
    } catch (error) {
      console.error("하루 목표 조회 실패:", error);
      setGoalMessage("인바디 정보를 불러오지 못했어요.");
    }
  }

  function changeTopping(id: string, change: number) {
    setSelectedToppings((previous) => {
      const next = { ...previous };
      const quantity = (next[id] ?? 0) + change;

      if (quantity <= 0) delete next[id];
      else next[id] = quantity;

      return next;
    });
  }

  function changeSide(id: string, change: number) {
    if (change > 0 && !isOptionAvailable(id)) return;

    setSelectedSides((previous) => {
      const next = { ...previous };
      const quantity = (next[id] ?? 0) + change;

      if (quantity <= 0) {
        delete next[id];
      } else {
        if (quantity > getOptionStock(id)) return previous;
        next[id] = quantity;
      }

      return next;
    });
  }

  function changeDrink(id: string, change: number) {
    if (change > 0 && !isOptionAvailable(id)) return;

    setSelectedDrinks((previous) => {
      const next = { ...previous };
      const quantity = (next[id] ?? 0) + change;

      if (quantity <= 0) {
        delete next[id];
      } else {
        if (quantity > getOptionStock(id)) return previous;
        next[id] = quantity;
      }

      return next;
    });
  }

  // 장바구니에 현재 선택한 상품 담기
  async function handleAddToCart() {
    if (isAdding) return;

    if (!isAvailable) {
      window.alert(
        pizza.status !== "판매 중"
          ? "현재 판매 중인 상품이 아닙니다."
          : "현재 재고가 없습니다.",
      );
      return;
    }

    if (pizzaQuantity > stock) {
      window.alert(`현재 재고는 ${stock}개입니다.`);
      return;
    }

    if (isSideDrinkLoading || sideDrinkError) {
      window.alert("사이드 및 음료 정보를 확인한 뒤 다시 시도해주세요.");
      return;
    }

    for (const [id, quantity] of Object.entries(selectedSides)) {
      if (!isOptionAvailable(id) || quantity > getOptionStock(id)) {
        window.alert("선택한 사이드의 판매 상태 또는 재고를 확인해주세요.");
        return;
      }
    }

    for (const [id, quantity] of Object.entries(selectedDrinks)) {
      if (!isOptionAvailable(id) || quantity > getOptionStock(id)) {
        window.alert("선택한 음료의 판매 상태 또는 재고를 확인해주세요.");
        return;
      }
    }

    setIsAdding(true);

    try {
      const cartItem: CartItem = {
        cartId: `${pizza.id}-${Date.now()}`,
        pizzaId: pizza.id,
        variantId: selectedVariant.id,
        pizzaQuantity,
        toppings: { ...selectedToppings },
        sides: { ...selectedSides },
        drinks: { ...selectedDrinks },
        unitPrice: wholePrice,
        totalPrice: orderPrice,
      };

      const supabase = createClient();

      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error) throw error;

      if (!session) {
        sessionStorage.setItem(PENDING_CART_KEY, JSON.stringify(cartItem));

        setDialog("login");
        return;
      }

      const result = await addMemberCart(cartItem);

      if (result === null) {
        window.alert("로그인 인증을 확인할 수 없습니다. 다시 로그인해 주세요.");
        return;
      }

      setVariantId(pizza.default_variant_id);
      setPizzaQuantity(1);
      setBasis("slice");
      setSelectedToppings({});
      setSelectedSides({});
      setSelectedDrinks({});

      window.dispatchEvent(new Event("cart-updated"));
      setDialog("cart");
    } catch (error) {
      console.error("장바구니 상품 추가 실패:", error);
      window.alert("장바구니에 상품을 담지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] px-4 py-8 text-black md:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-block text-sm font-semibold text-black"
          >
            ← 메뉴 목록
          </Link>

          <Link
            href="/cart"
            className="rounded-lg border border-orange-500 px-4 py-2 text-sm font-bold text-orange-600 transition hover:bg-orange-50"
          >
            장바구니 바로가기
          </Link>
        </div>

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
          <section className="space-y-5">
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex flex-col gap-5 sm:flex-row">
                <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-gray-100 text-sm font-semibold text-gray-500 sm:w-48">
                  {pizza.image_url?.trim() ? (
                    <Image
                      src={pizza.image_url}
                      alt={pizza.name}
                      width={400}
                      height={400}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span>이미지 준비 중</span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-center">
                  <p className="text-sm font-bold text-orange-600">
                    {pizza.brand}
                  </p>
                  <h2 className="mt-2 text-2xl font-black">{pizza.name}</h2>
                  <p className="mt-2 text-sm text-gray-700">{pizza.category}</p>

                  {pizza.description && (
                    <p className="mt-3 text-sm leading-6 text-gray-600">
                      {pizza.description}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        isAvailable
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {isAvailable
                        ? "판매 중"
                        : pizza.status !== "판매 중"
                          ? "판매 중지"
                          : "품절"}
                    </span>

                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold">
                      재고 {numberFormat(stock)}개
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

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">사이즈 및 도우 · 엣지</h3>
              <p className="mb-4 mt-1 text-sm text-gray-600">
                실제 등록된 조합 중 하나를 선택해 주세요.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {pizza.variants.map((variant: Pizza["variants"][number]) => (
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

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">토핑 추가</h3>
              <p className="mb-4 mt-1 text-sm text-gray-600">
                전체 피자 공통 토핑
              </p>

              {availableToppings.length === 0 ? (
                <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                  등록된 토핑이 없습니다.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {availableToppings.map(
                    (topping: (typeof pizzaData.toppings)[number]) => {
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
                            {topping.estimated_nutrients.length > 0 && (
                              <p className="mt-1 text-xs text-orange-700">
                                일부 영양값 추정치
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
                              className="h-8 w-8 rounded-full bg-black font-bold text-white"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">사이드 추가</h3>
              <p className="mb-4 mt-1 text-sm text-gray-600">사이드 메뉴</p>

              {isSideDrinkLoading ? (
                <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                  사이드 메뉴를 불러오는 중입니다.
                </p>
              ) : sideDrinkError ? (
                <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
                  {sideDrinkError}
                </p>
              ) : (
                <div className="space-y-3">
                  {availableSides.map(
                    (side: (typeof pizzaData.sides)[number]) => {
                      const quantity = selectedSides[side.id] ?? 0;
                      const dbItem = getOptionInventory(side.id);
                      const available = isOptionAvailable(side.id);
                      const currentStock = getOptionStock(side.id);

                      return (
                        <div
                          key={side.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-3"
                        >
                          <div>
                            <p className="font-bold">{side.name}</p>
                            <p className="mt-1 text-sm text-gray-600">
                              {dbItem
                                ? `${numberFormat(dbItem.price)}원`
                                : "DB 등록 정보 없음"}{" "}
                              · {side.total_weight_g}g
                            </p>
                            <p
                              className={`mt-1 text-xs font-semibold ${
                                available ? "text-green-700" : "text-red-600"
                              }`}
                            >
                              {!dbItem
                                ? "판매 정보 없음"
                                : dbItem.status !== "판매 중"
                                  ? "판매 중지"
                                  : currentStock <= 0
                                    ? "품절"
                                    : `재고 ${currentStock}개`}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => changeSide(side.id, -1)}
                              disabled={quantity <= 0}
                              className="h-8 w-8 rounded-full border font-bold disabled:opacity-40"
                            >
                              −
                            </button>
                            <span className="w-4 text-center font-bold">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeSide(side.id, 1)}
                              disabled={!available || quantity >= currentStock}
                              className="h-8 w-8 rounded-full bg-black font-bold text-white disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">음료 추가</h3>

              {isSideDrinkLoading ? (
                <p className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                  음료 메뉴를 불러오는 중입니다.
                </p>
              ) : sideDrinkError ? (
                <p className="mt-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">
                  {sideDrinkError}
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {availableDrinks.map(
                    (drink: (typeof pizzaData.drinks)[number]) => {
                      const quantity = selectedDrinks[drink.id] ?? 0;
                      const dbItem = getOptionInventory(drink.id);
                      const available = isOptionAvailable(drink.id);
                      const currentStock = getOptionStock(drink.id);

                      return (
                        <div
                          key={drink.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-3"
                        >
                          <div>
                            <p className="font-bold">
                              {drink.name}
                              {drink.is_zero && (
                                <span className="ml-2 text-xs text-green-700">
                                  ZERO
                                </span>
                              )}
                            </p>
                            <p className="mt-1 text-sm text-gray-600">
                              {drink.volume_ml}ml ·{" "}
                              {dbItem
                                ? `${numberFormat(dbItem.price)}원`
                                : "DB 등록 정보 없음"}
                            </p>
                            <p
                              className={`mt-1 text-xs font-semibold ${
                                available ? "text-green-700" : "text-red-600"
                              }`}
                            >
                              {!dbItem
                                ? "판매 정보 없음"
                                : dbItem.status !== "판매 중"
                                  ? "판매 중지"
                                  : currentStock <= 0
                                    ? "품절"
                                    : `재고 ${currentStock}개`}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => changeDrink(drink.id, -1)}
                              disabled={quantity <= 0}
                              className="h-8 w-8 rounded-full border font-bold disabled:opacity-40"
                            >
                              −
                            </button>
                            <span className="w-4 text-center font-bold">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeDrink(drink.id, 1)}
                              disabled={!available || quantity >= currentStock}
                              className="h-8 w-8 rounded-full bg-black font-bold text-white disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-black">수량</h3>

              <div className="mt-3 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    setPizzaQuantity((quantity) => Math.max(1, quantity - 1))
                  }
                  disabled={pizzaQuantity <= 1}
                  className="h-10 w-10 rounded-full border text-lg font-bold disabled:opacity-40"
                >
                  −
                </button>
                <span className="text-xl font-black">{pizzaQuantity}</span>
                <button
                  type="button"
                  onClick={() =>
                    setPizzaQuantity((quantity) =>
                      Math.min(stock, quantity + 1),
                    )
                  }
                  disabled={!isAvailable || pizzaQuantity >= stock}
                  className="h-10 w-10 rounded-full bg-black text-lg font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  +
                </button>
                <span className="text-sm text-gray-600">
                  피자 1판은 임시 {slices}조각 기준
                </span>
              </div>

              <p className="mt-2 text-xs text-gray-500">
                구매 가능 수량: 최대 {numberFormat(stock)}개
              </p>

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
                  사이드 포함 주문 중량: {numberFormat(orderWeight)}g
                </p>
                <p className="mt-1 text-sm">
                  음료 총용량: {numberFormat(drinkVolume)}ml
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

          <aside className="space-y-5 lg:sticky lg:top-6">
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-orange-600">
                    NUTRITION ANALYSIS
                  </p>
                  <h2 className="mt-1 text-xl font-black">예상 영양성분</h2>
                </div>
                <div className="flex gap-1 rounded-full bg-gray-100 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setGoal(null);
                      setGoalMessage("");
                    }}
                    className={`rounded-full px-3 py-1 ${
                      goal ? "text-gray-700" : "bg-black text-white"
                    }`}
                  >
                    일반 기준
                  </button>
                  <button
                    type="button"
                    onClick={showPersonalGoal}
                    className={`rounded-full px-3 py-1 ${
                      goal ? "bg-black text-white" : "text-gray-700"
                    }`}
                  >
                    인바디 기준
                  </button>
                </div>
              </div>

              {goalMessage && (
                <p className="mt-3 text-xs text-orange-700">{goalMessage}</p>
              )}
              {goal && (
                <p className="mt-3 text-xs leading-5 text-gray-600">
                  열량과 단백질만 인바디 목표로 바뀌어요. 가벼운 활동 기준의
                  참고용 수치예요.
                </p>
              )}

              <div className="my-5 grid grid-cols-3 gap-2 rounded-xl bg-gray-100 p-1">
                {[
                  { value: "slice", label: "1조각" },
                  { value: "whole", label: "한 판" },
                  { value: "order", label: "전체 주문" },
                ].map((item: { value: string; label: string }) => (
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
                  영양성분은 등록된 JSON 데이터를 기준으로 계산합니다. 토핑에
                  추정 영양값이 포함된 경우 실제 수치와 차이가 발생할 수
                  있습니다. 하루 기준 수치는 일반 참고값이며 공식 제품별 기준은
                  아닙니다.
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
                  {selectedToppingItems.map(
                    (item: (typeof pizzaData.toppings)[number]) => (
                      <div key={item.id} className="flex justify-between">
                        <span>
                          토핑 · {item.name} × {selectedToppings[item.id]}
                        </span>
                        <strong>
                          {numberFormat(item.price * selectedToppings[item.id])}
                          원
                        </strong>
                      </div>
                    ),
                  )}

                  {selectedSideItems.map(
                    (item: (typeof pizzaData.sides)[number]) => (
                      <div key={item.id} className="flex justify-between">
                        <span>
                          사이드 · {item.name} × {selectedSides[item.id]}
                        </span>
                        <strong>
                          {numberFormat(
                            getOptionPrice(item.id) * selectedSides[item.id],
                          )}
                          원
                        </strong>
                      </div>
                    ),
                  )}

                  {selectedDrinkItems.map(
                    (item: {
                      drink: (typeof pizzaData.drinks)[number];
                      quantity: number;
                    }) => (
                      <div key={item.drink.id} className="flex justify-between">
                        <span>
                          음료 · {item.drink.name} × {item.quantity}
                        </span>
                        <strong>
                          {numberFormat(
                            getOptionPrice(item.drink.id) * item.quantity,
                          )}
                          원
                        </strong>
                      </div>
                    ),
                  )}
                </div>
              )}

              <div className="mt-5 border-t pt-4">
                <div className="flex justify-between">
                  <span className="font-bold">최종 결제 예상 금액</span>
                  <strong className="text-xl font-black">
                    {numberFormat(orderPrice)}원
                  </strong>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={
                    isAdding ||
                    !isAvailable ||
                    isStockExceeded ||
                    isSideDrinkLoading ||
                    !!sideDrinkError
                  }
                  className="mt-4 w-full rounded-xl bg-orange-500 px-4 py-3 font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {!isAvailable
                    ? pizza.status !== "판매 중"
                      ? "판매 중지된 상품"
                      : "품절"
                    : isSideDrinkLoading
                      ? "메뉴 정보 확인 중..."
                      : sideDrinkError
                        ? "메뉴 정보 조회 실패"
                        : isAdding
                          ? "확인 및 저장 중..."
                          : isStockExceeded
                            ? "재고 수량 초과"
                            : "장바구니 담기"}
                </button>

                <p className="mt-2 text-xs text-gray-600">
                  선택한 피자와 옵션, 수량 및 총금액이 장바구니에 저장됩니다.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* 로그인 안내 / 장바구니 이동 확인 모달 */}
      {dialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-dialog-title"
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl"
          >
            <h2 id="cart-dialog-title" className="text-xl font-black">
              {dialog === "login"
                ? "로그인이 필요합니다"
                : "장바구니에 담았습니다"}
            </h2>

            <p className="mt-3 text-sm leading-6 text-gray-600">
              {dialog === "login"
                ? "장바구니를 이용하려면 로그인이 필요합니다. 로그인 페이지로 이동할까요?"
                : "장바구니 페이지로 이동하시겠습니까?"}
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  if (dialog === "login") {
                    sessionStorage.removeItem(PENDING_CART_KEY);
                  }

                  setDialog(null);
                }}
                className="flex-1 rounded-lg border border-gray-300 px-4 py-3 text-sm font-bold text-gray-700 transition hover:bg-gray-100"
              >
                아니요
              </button>

              <button
                type="button"
                onClick={() => {
                  if (dialog === "login") {
                    const next = `${window.location.pathname}?resumeCart=1`;

                    setDialog(null);

                    window.location.href = `/login?next=${encodeURIComponent(next)}`;
                  } else {
                    router.push("/cart");
                  }
                }}
                className="flex-1 rounded-lg bg-orange-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-orange-600"
              >
                예
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
