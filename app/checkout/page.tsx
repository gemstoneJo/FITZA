"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import pizzaData from "../../data/Pizza.json";
import { getCart, saveCart } from "../../lib/cart";
import { createClient } from "@/lib/supabase/client";
import { createOrder } from "./actions";
import type { CartItem } from "../types/cart";
import { getCartNutrition } from "../../lib/cartNutrition";

type Pizza = (typeof pizzaData.items)[number];
type PaymentMethod = "card" | "easy";

export default function CheckoutPage() {
  const [checkoutItems, setCheckoutItems] = useState<CartItem[]>([]);
  const [isReady, setIsReady] = useState(false);

  const [people, setPeople] = useState(2);

  const [recipient, setRecipient] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [request, setRequest] = useState("");

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");

  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [orderId, setOrderId] = useState<number | null>(null);

  // 주문할 상품 및 장바구니에서 선택한 인원수 불러오기
  useEffect(() => {
    try {
      const savedItems = sessionStorage.getItem("fitza-checkout");
      const savedPeople = sessionStorage.getItem("fitza-checkout-people");

      if (savedItems) {
        const parsedItems = JSON.parse(savedItems) as CartItem[];
        setCheckoutItems(parsedItems);
      }

      if (savedPeople) {
        const parsedPeople = Number(savedPeople);

        if (
          Number.isInteger(parsedPeople) &&
          parsedPeople >= 1 &&
          parsedPeople <= 99
        ) {
          setPeople(parsedPeople);
        }
      }
    } catch (error) {
      console.error("주문 정보 불러오기 실패:", error);
    }

    setIsReady(true);
  }, []);

  // 상품 정보 찾기
  function getPizza(item: CartItem): Pizza | undefined {
    return pizzaData.items.find((pizza) => pizza.id === item.pizzaId);
  }

  // 옵션 이름 가져오기
  function getOptionNames(
    selectedOptions: Record<string, number>,
    options: { id: string; name: string }[],
  ) {
    return Object.entries(selectedOptions)
      .filter(([, quantity]) => quantity > 0)
      .map(([id, quantity]) => {
        const option = options.find((item) => item.id === id);
        return option ? `${option.name} × ${quantity}` : null;
      })
      .filter(Boolean)
      .join(", ");
  }

  // 회원정보 가져오기
  async function handleLoadProfile() {
    if (isLoadingProfile) return;

    setIsLoadingProfile(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        console.error(
          "로그인 정보 조회 오류:",
          "message:",
          String(authError.message),
          "name:",
          String(authError.name),
        );

        throw new Error(
          authError.message || "로그인 정보를 확인할 수 없습니다.",
        );
      }

      if (!user) {
        throw new Error("로그인이 필요한 기능입니다.");
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("name, phone, address")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (error) {
        console.error(
          "회원정보 조회 오류:",
          "message:",
          String(error.message),
          "code:",
          String(error.code),
          "details:",
          String(error.details),
          "hint:",
          String(error.hint),
        );

        throw new Error(
          `회원정보 조회 실패: ${error.message || error.code || "알 수 없는 오류"}`,
        );
      }

      if (!profile) {
        throw new Error("등록된 회원정보가 없습니다.");
      }

      setRecipient(profile.name ?? "");
      setPhone(profile.phone ?? "");
      setAddress(profile.address ?? "");

      alert("회원정보를 배송정보에 입력했습니다.");
    } catch (error) {
      console.error(
        "회원정보 가져오기 실패:",
        error instanceof Error ? error.message : String(error),
      );

      alert(
        error instanceof Error
          ? error.message
          : "회원정보를 불러오는 중 문제가 발생했습니다.",
      );
    } finally {
      setIsLoadingProfile(false);
    }
  }

  // 주문 금액 계산
  const totalPrice = checkoutItems.reduce(
    (total, item) => total + item.totalPrice,
    0,
  );

  // 주문 영양정보 계산
  const totalNutrition = getCartNutrition(checkoutItems);

  // 1인당 영양정보 계산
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

  // 숫자 표시: 소수점 반올림
  function formatNumber(value: number) {
    return Math.round(value).toLocaleString("ko-KR");
  }

  // 금액 표시
  function formatPrice(value: number) {
    return `${value.toLocaleString("ko-KR")}원`;
  }

  // 결제하기
  async function handlePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (checkoutItems.length === 0) {
      alert("주문할 상품이 없습니다.");
      return;
    }

    if (isPaying) return;

    // 배송 정보 확인
    if (!recipient.trim() || !phone.trim() || !address.trim()) {
      alert("배송 정보를 모두 입력해 주세요.");
      return;
    }

    setIsPaying(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw new Error("로그인 정보를 확인할 수 없습니다.");
      }

      // 주문 상품 데이터 생성
      const orderItems = checkoutItems.map((item) => {
        const pizza = getPizza(item);

        const variant = pizza?.variants.find(
          (option) => option.id === item.variantId,
        );

        return {
          cartId: item.cartId,
          pizzaId: String(item.pizzaId),
          pizzaName: pizza?.name ?? String(item.pizzaId),
          variantId: item.variantId,
          variantName: variant
            ? `${variant.size} ${variant.option}`
            : item.variantId,
          pizzaQuantity: item.pizzaQuantity,
          toppings: item.toppings ?? {},
          sides: item.sides ?? {},
          drinks: item.drinks ?? {},
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
        };
      });

      // 서버에 주문 저장
      const result = await createOrder({
        items: orderItems,
        recipient,
        phone,
        address: address.trim(),
        request,
        paymentMethod,
        partySize: people,
      });

      if (!result.success || !result.orderId) {
        throw new Error(result.message || "주문 저장에 실패했습니다.");
      }

      // 비회원 장바구니 정리
      if (!user) {
        const orderedIds = checkoutItems.map((item) => item.cartId);

        const remainingCart = getCart().filter(
          (item) => !orderedIds.includes(item.cartId),
        );

        saveCart(remainingCart);
      }

      sessionStorage.removeItem("fitza-checkout");
      sessionStorage.removeItem("fitza-checkout-people");

      window.dispatchEvent(new Event("cart-updated"));

      setOrderId(result.orderId);
      setIsPaid(true);
    } catch (error) {
      console.error(
        "결제 처리 실패:",
        error instanceof Error ? error.message : String(error),
      );

      alert(
        error instanceof Error
          ? error.message
          : "결제 처리 중 문제가 발생했습니다. 다시 시도해 주세요.",
      );
    } finally {
      setIsPaying(false);
    }
  }

  // 상품 정보 준비 중
  if (!isReady) {
    return (
      <main className="mx-auto w-full max-w-7xl px-6 py-10">
        주문 정보를 불러오는 중입니다.
      </main>
    );
  }

  // 주문 상품 없음
  if (checkoutItems.length === 0 && !isPaid) {
    return (
      <main className="mx-auto w-full max-w-7xl px-6 py-16 text-center">
        <h1 className="text-2xl font-bold">주문할 상품이 없습니다.</h1>
        <p className="mt-3 text-gray-500">장바구니에서 상품을 선택해 주세요.</p>
        <Link
          href="/cart"
          className="mt-6 inline-block rounded-lg bg-black px-6 py-3 text-white"
        >
          장바구니로 돌아가기
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-8">
      {/* 페이지 제목 */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-2 text-sm text-gray-500">FITZA / 주문</p>
          <h1 className="text-3xl font-bold">주문서 · 모의 결제</h1>
        </div>

        {!isPaid && (
          <Link
            href="/cart"
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium transition hover:bg-gray-100"
          >
            장바구니 수정
          </Link>
        )}
      </div>

      {isPaid ? (
        <section className="rounded-2xl border border-gray-200 px-6 py-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-orange-100 text-3xl text-orange-500">
            ✓
          </div>

          <h2 className="mt-6 text-2xl font-bold">
            모의 결제가 완료되었습니다.
          </h2>

          <p className="mt-3 text-gray-500">
            FITZA 주문 기능을 이용해 주셔서 감사합니다.
          </p>

          <div className="mx-auto mt-8 max-w-md rounded-xl bg-gray-50 p-6 text-left">
            <div className="flex justify-between border-b border-gray-200 pb-4">
              <span className="text-gray-500">주문번호</span>
              <span className="font-bold">FITZA-{orderId}</span>
            </div>

            <div className="mt-4 flex justify-between">
              <span className="text-gray-500">주문 상품 수</span>
              <span className="font-semibold">{checkoutItems.length}개</span>
            </div>

            <div className="mt-4 flex justify-between">
              <span className="text-gray-500">받는 사람</span>
              <span className="font-semibold">{recipient}</span>
            </div>

            <div className="mt-4 flex justify-between">
              <span className="text-gray-500">결제 수단</span>
              <span className="font-semibold">
                {paymentMethod === "card" ? "모의 카드" : "모의 간편결제"}
              </span>
            </div>

            <div className="mt-5 flex justify-between border-t border-gray-200 pt-5">
              <span className="font-semibold">결제 금액</span>
              <span className="text-xl font-bold text-orange-600">
                {formatPrice(totalPrice)}
              </span>
            </div>
          </div>

          <Link
            href="/"
            className="mt-8 inline-block rounded-lg bg-black px-8 py-3 font-semibold text-white transition hover:bg-gray-800"
          >
            홈으로 이동
          </Link>
        </section>
      ) : (
        <form onSubmit={handlePayment}>
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.65fr_1fr]">
            <div className="space-y-8">
              {/* 주문 메뉴 확인 */}
              <section className="rounded-2xl border border-gray-200 p-6">
                <h2 className="mb-6 text-xl font-bold">주문 메뉴 확인</h2>

                <div className="divide-y divide-gray-200">
                  {checkoutItems.map((item) => {
                    const pizza = getPizza(item);

                    const variant = pizza?.variants.find(
                      (option) => option.id === item.variantId,
                    );

                    if (!pizza || !variant) return null;

                    const toppings = getOptionNames(
                      item.toppings ?? {},
                      pizzaData.toppings,
                    );

                    const sides = getOptionNames(
                      item.sides ?? {},
                      pizzaData.sides,
                    );

                    const drinks = getOptionNames(
                      item.drinks ?? {},
                      pizzaData.drinks,
                    );

                    return (
                      <div
                        key={item.cartId}
                        className="flex flex-wrap items-start justify-between gap-4 py-5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">
                            {pizza.brand} · {pizza.name}
                          </p>

                          <p className="mt-1 text-sm text-gray-500">
                            {variant.size} · {variant.option} ·{" "}
                            {item.pizzaQuantity}판
                          </p>

                          {toppings && (
                            <p className="mt-2 text-sm text-gray-600">
                              토핑: {toppings}
                            </p>
                          )}

                          {sides && (
                            <p className="mt-1 text-sm text-gray-600">
                              사이드: {sides}
                            </p>
                          )}

                          {drinks && (
                            <p className="mt-1 text-sm text-gray-600">
                              음료: {drinks}
                            </p>
                          )}
                        </div>

                        <p className="shrink-0 font-semibold">
                          {formatPrice(item.totalPrice)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 배송 정보 */}
              <section className="rounded-2xl border border-gray-200 p-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-bold">배송 정보</h2>

                  <button
                    type="button"
                    onClick={handleLoadProfile}
                    disabled={isLoadingProfile || isPaying}
                    className="rounded-lg border border-orange-500 px-4 py-2 text-sm font-semibold text-orange-600 transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isLoadingProfile
                      ? "회원정보 불러오는 중..."
                      : "회원정보 가져오기"}
                  </button>
                </div>

                <div className="space-y-5">
                  <div>
                    <label
                      htmlFor="recipient"
                      className="mb-2 block text-sm font-medium"
                    >
                      받는 사람
                    </label>

                    <input
                      id="recipient"
                      type="text"
                      value={recipient}
                      onChange={(event) => setRecipient(event.target.value)}
                      placeholder="이름을 입력해 주세요."
                      required
                      className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none transition focus:border-black"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="phone"
                      className="mb-2 block text-sm font-medium"
                    >
                      연락처
                    </label>

                    <input
                      id="phone"
                      type="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="010-0000-0000"
                      required
                      className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none transition focus:border-black"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="address"
                      className="mb-2 block text-sm font-medium"
                    >
                      배송 주소
                    </label>

                    <input
                      id="address"
                      type="text"
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      placeholder="주소를 입력해 주세요."
                      required
                      className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none transition focus:border-black"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="request"
                      className="mb-2 block text-sm font-medium"
                    >
                      요청사항
                    </label>

                    <textarea
                      id="request"
                      value={request}
                      onChange={(event) => setRequest(event.target.value)}
                      placeholder="예: 문 앞에 놓아 주세요."
                      rows={3}
                      className="w-full resize-none rounded-lg border border-gray-300 px-4 py-3 outline-none transition focus:border-black"
                    />
                  </div>
                </div>
              </section>

              {/* 결제 수단 */}
              <section className="rounded-2xl border border-gray-200 p-6">
                <h2 className="mb-6 text-xl font-bold">
                  결제 수단{" "}
                  <span className="text-sm text-gray-500">(모의 결제)</span>
                </h2>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={isPaying}
                    onClick={() => setPaymentMethod("card")}
                    className={`rounded-xl border p-5 text-center transition disabled:cursor-not-allowed ${
                      paymentMethod === "card"
                        ? "border-black bg-gray-50 font-bold"
                        : "border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <span className="block text-2xl">💳</span>
                    <span className="mt-2 block">모의 카드</span>
                  </button>

                  <button
                    type="button"
                    disabled={isPaying}
                    onClick={() => setPaymentMethod("easy")}
                    className={`rounded-xl border p-5 text-center transition disabled:cursor-not-allowed ${
                      paymentMethod === "easy"
                        ? "border-black bg-gray-50 font-bold"
                        : "border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <span className="block text-2xl">📱</span>
                    <span className="mt-2 block">모의 간편결제</span>
                  </button>
                </div>
              </section>
            </div>

            {/* 오른쪽 영역 */}
            <aside className="space-y-6 lg:sticky lg:top-6">
              {/* 영양정보 */}
              <section className="rounded-2xl border border-gray-200 p-6">
                <div className="mb-5">
                  <h2 className="text-xl font-bold">주문 영양정보</h2>
                  <p className="mt-2 rounded-lg bg-orange-50 px-3 py-2 text-sm font-semibold text-orange-700">
                    {people}명이 똑같이 나눠 먹을 때
                  </p>
                </div>

                <div className="mb-5 flex items-center justify-between rounded-lg bg-gray-50 p-3">
                  <span className="text-sm font-medium">인원수</span>

                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setPeople((prev) => Math.max(1, prev - 1))}
                      disabled={isPaying || people <= 1}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 hover:bg-white disabled:opacity-40"
                    >
                      −
                    </button>

                    <span className="w-5 text-center font-semibold">
                      {people}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setPeople((prev) => Math.min(99, prev + 1))
                      }
                      disabled={isPaying || people >= 99}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 hover:bg-white disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>

                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500">
                      <th className="py-3 text-left font-medium">항목</th>
                      <th className="py-3 text-right font-medium">주문 전체</th>
                      <th className="py-3 text-right font-medium">
                        1인당 예상
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {[
                      {
                        label: "총중량",
                        value: totalNutrition.weight,
                        personValue: perPersonNutrition.weight,
                        unit: "g",
                      },
                      {
                        label: "열량",
                        value: totalNutrition.kcal,
                        personValue: perPersonNutrition.kcal,
                        unit: "kcal",
                      },
                      {
                        label: "탄수화물",
                        value: totalNutrition.carbs_g,
                        personValue: perPersonNutrition.carbs_g,
                        unit: "g",
                      },
                      {
                        label: "단백질",
                        value: totalNutrition.protein_g,
                        personValue: perPersonNutrition.protein_g,
                        unit: "g",
                      },
                      {
                        label: "총지방",
                        value: totalNutrition.fat_g,
                        personValue: perPersonNutrition.fat_g,
                        unit: "g",
                      },
                      {
                        label: "당류",
                        value: totalNutrition.sugar_g,
                        personValue: perPersonNutrition.sugar_g,
                        unit: "g",
                      },
                      {
                        label: "포화지방",
                        value: totalNutrition.saturated_fat_g,
                        personValue: perPersonNutrition.saturated_fat_g,
                        unit: "g",
                      },
                      {
                        label: "나트륨",
                        value: totalNutrition.sodium_mg,
                        personValue: perPersonNutrition.sodium_mg,
                        unit: "mg",
                      },
                    ].map((row) => (
                      <tr
                        key={row.label}
                        className="border-b border-gray-100 last:border-0"
                      >
                        <td className="py-3 font-medium">{row.label}</td>
                        <td className="py-3 text-right">
                          {formatNumber(row.value)} {row.unit}
                        </td>
                        <td className="py-3 text-right text-gray-500">
                          {formatNumber(row.personValue)} {row.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <p className="mt-4 text-xs leading-5 text-gray-400">
                  토핑·사이드·음료까지 더한 값입니다. 음료는 총중량에서 빠져
                  있습니다.
                </p>
              </section>

              {/* 결제 금액 */}
              <section className="rounded-2xl border border-gray-200 p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">
                      {people}명 기준 1인당 예상 금액
                    </span>
                    <span className="font-semibold">
                      {formatPrice(Math.round(totalPrice / people))}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-gray-200 pt-4">
                    <span className="font-semibold">총 결제 금액</span>
                    <span className="text-2xl font-bold">
                      {formatPrice(totalPrice)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isPaying}
                  className="mt-6 w-full rounded-xl bg-black px-5 py-4 font-bold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                >
                  {isPaying
                    ? "결제 처리 중..."
                    : `${formatPrice(totalPrice)} 결제하기`}
                </button>

                <p className="mt-3 text-center text-xs leading-5 text-gray-400">
                  결제는 주문 전체 금액으로 진행됩니다.
                  <br />
                  모의 결제이며 실제 결제는 진행되지 않습니다.
                </p>
              </section>
            </aside>
          </div>
        </form>
      )}

      <footer className="mt-16 border-t border-gray-200 py-8 text-center text-sm text-gray-400">
        <p>팀 도우너즈 · 영양성분 출처 · 문의</p>
      </footer>
    </main>
  );
}
