"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import Script from "next/script";
import pizzaData from "../../data/Pizza.json";
import { getCart, saveCart } from "../../lib/cart";
import { createClient } from "@/lib/supabase/client";
import { createOrder } from "./actions";
import type { CartItem } from "../types/cart";
import { getCartNutrition } from "../../lib/cartNutrition";

type Pizza = (typeof pizzaData.items)[number];
type PaymentMethod = "card" | "easy" | "fail";

declare global {
  interface Window {
    daum?: {
      Postcode: new (options: {
        oncomplete: (data: { zonecode: string; address: string }) => void;
      }) => {
        open: () => void;
      };
    };
  }
}

export default function CheckoutPage() {
  const [checkoutItems, setCheckoutItems] = useState<CartItem[]>([]);
  const [isReady, setIsReady] = useState(false);

  const [people, setPeople] = useState(2);

  const [recipient, setRecipient] = useState("");
  const [phone, setPhone] = useState("");
  const [postcode, setPostcode] = useState("");
  const [address, setAddress] = useState("");
  const [detailAddress, setDetailAddress] = useState("");
  const [request, setRequest] = useState("");

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");

  const [isPostcodeLoaded, setIsPostcodeLoaded] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [orderId, setOrderId] = useState<number | null>(null);

  // 주문할 상품 불러오기
  useEffect(() => {
    try {
      const savedItems = sessionStorage.getItem("fitza-checkout");

      if (savedItems) {
        const parsedItems = JSON.parse(savedItems) as CartItem[];
        setCheckoutItems(parsedItems);
      }
    } catch (error) {
      console.error("주문 상품 불러오기 실패:", error);
    }

    setIsReady(true);
  }, []);

  // 상품 정보 찾기
  function getPizza(item: CartItem): Pizza | undefined {
    return pizzaData.items.find((pizza) => pizza.id === item.pizzaId);
  }

  // 피자 옵션 이름 가져오기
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

  // 주소 검색 창 열기
  function openAddressSearch() {
    if (!window.daum?.Postcode) {
      alert(
        "주소 검색 서비스를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.",
      );
      return;
    }

    new window.daum.Postcode({
      oncomplete: (data) => {
        setPostcode(data.zonecode);
        setAddress(data.address);
        setDetailAddress("");
      },
    }).open();
  }

  // 주문 금액 계산
  const totalPrice = checkoutItems.reduce(
    (total, item) => total + item.totalPrice,
    0,
  );

  // 주문 영양정보 계산
  const totalNutrition = getCartNutrition(checkoutItems);

  // 숫자 표시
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

    if (isPaying) {
      return;
    }

    // 배송 정보 확인
    if (
      !recipient.trim() ||
      !phone.trim() ||
      !postcode ||
      !address.trim() ||
      !detailAddress.trim()
    ) {
      alert("배송 정보를 모두 입력해 주세요.");
      return;
    }

    setIsPaying(true);

    try {
      // 결제 실패 테스트
      // 주문 저장이나 장바구니 삭제를 실행하지 않음
      if (paymentMethod === "fail") {
        alert(
          "모의 결제에 실패했습니다.\n다시 결제를 시도해 주세요.\n\n장바구니와 주문 정보는 그대로 유지됩니다.",
        );
        return;
      }

      // 현재 로그인 상태 확인
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw new Error("로그인 정보를 확인할 수 없습니다.");
      }

      // 상품 정보를 포함한 주문 데이터 생성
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

      // 서버에 주문 저장 요청
      const result = await createOrder({
        items: orderItems,
        recipient,
        phone,
        address: `(${postcode}) ${address} ${detailAddress}`,
        request,
        paymentMethod,
        partySize: people,
      });

      // 주문 저장 실패 시 장바구니 유지
      if (!result.success || !result.orderId) {
        throw new Error(result.message || "주문 저장에 실패했습니다.");
      }

      // 비회원 장바구니 정리
      // 회원 장바구니는 서버 트랜잭션에서 삭제됨
      if (!user) {
        const orderedIds = checkoutItems.map((item) => item.cartId);

        const remainingCart = getCart().filter(
          (item) => !orderedIds.includes(item.cartId),
        );

        saveCart(remainingCart);
      }

      // 주문 저장 성공 후 체크아웃 정보 삭제
      sessionStorage.removeItem("fitza-checkout");

      // 장바구니 수량 갱신 이벤트
      window.dispatchEvent(new Event("cart-updated"));

      // 주문번호 저장
      setOrderId(result.orderId);

      // 결제 완료 화면 표시
      setIsPaid(true);
    } catch (error) {
      console.error("결제 처리 실패:", error);

      alert(
        error instanceof Error
          ? error.message
          : "결제 처리 중 문제가 발생했습니다. 다시 시도해 주세요.",
      );
    } finally {
      setIsPaying(false);
    }
  }

  // 상품 정보가 준비되지 않은 경우
  if (!isReady) {
    return (
      <main className="mx-auto w-full max-w-7xl px-6 py-10">
        주문 정보를 불러오는 중입니다.
      </main>
    );
  }

  // 주문 상품이 없는 경우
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
      {/* 다음 우편번호 서비스 */}
      <Script
        src="https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js"
        strategy="afterInteractive"
        onLoad={() => setIsPostcodeLoaded(true)}
        onError={() => {
          console.error("주소 검색 서비스를 불러오지 못했습니다.");
        }}
      />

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
            {/* 왼쪽 영역 */}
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

                    if (!pizza || !variant) {
                      return null;
                    }

                    const toppings = getOptionNames(
                      item.toppings,
                      pizzaData.toppings,
                    );

                    const sides = getOptionNames(item.sides, pizzaData.sides);

                    const drinks = getOptionNames(
                      item.drinks,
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
                <h2 className="mb-6 text-xl font-bold">배송 정보</h2>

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

                  {/* 주소 검색 */}
                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      배송지
                    </label>

                    <div className="mb-2 flex gap-2">
                      <input
                        type="text"
                        value={postcode}
                        placeholder="우편번호"
                        readOnly
                        className="w-32 rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 outline-none"
                      />

                      <button
                        type="button"
                        onClick={openAddressSearch}
                        disabled={!isPostcodeLoaded}
                        className="rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                      >
                        {isPostcodeLoaded ? "주소 검색" : "불러오는 중..."}
                      </button>
                    </div>

                    <input
                      type="text"
                      value={address}
                      placeholder="주소 검색 버튼을 눌러 주세요."
                      readOnly
                      required
                      className="mb-2 w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 outline-none"
                    />

                    <input
                      type="text"
                      value={detailAddress}
                      onChange={(event) => setDetailAddress(event.target.value)}
                      placeholder="상세 주소를 입력해 주세요."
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

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("card")}
                    className={`rounded-xl border p-5 text-center transition ${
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
                    onClick={() => setPaymentMethod("easy")}
                    className={`rounded-xl border p-5 text-center transition ${
                      paymentMethod === "easy"
                        ? "border-black bg-gray-50 font-bold"
                        : "border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <span className="block text-2xl">📱</span>
                    <span className="mt-2 block">모의 간편결제</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("fail")}
                    className={`rounded-xl border p-5 text-center transition ${
                      paymentMethod === "fail"
                        ? "border-red-500 bg-red-50 font-bold text-red-600"
                        : "border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <span className="block text-2xl">❌</span>
                    <span className="mt-2 block">결제 실패 테스트</span>
                  </button>
                </div>

                {paymentMethod === "fail" && (
                  <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
                    실패 테스트를 선택했습니다. 결제하기를 눌러도 주문은
                    저장되지 않으며 장바구니 상품도 삭제되지 않습니다.
                  </p>
                )}
              </section>
            </div>

            {/* 오른쪽 영역 */}
            <aside className="space-y-6 lg:sticky lg:top-6">
              {/* 영양정보 */}
              <section className="rounded-2xl border border-gray-200 p-6">
                <div className="mb-5">
                  <h2 className="text-xl font-bold">주문 영양정보</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {people}명이 똑같이 나눌 때
                  </p>
                </div>

                <div className="mb-5 flex items-center justify-between rounded-lg bg-gray-50 p-3">
                  <span className="text-sm font-medium">인원수</span>

                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setPeople((prev) => Math.max(1, prev - 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 hover:bg-white"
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
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 hover:bg-white"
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
                        unit: "g",
                      },
                      {
                        label: "열량",
                        value: totalNutrition.kcal,
                        unit: "kcal",
                      },
                      {
                        label: "단백질",
                        value: totalNutrition.protein_g,
                        unit: "g",
                      },
                      {
                        label: "당류",
                        value: totalNutrition.sugar_g,
                        unit: "g",
                      },
                      {
                        label: "포화지방",
                        value: totalNutrition.saturated_fat_g,
                        unit: "g",
                      },
                      {
                        label: "나트륨",
                        value: totalNutrition.sodium_mg,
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
                          {formatNumber(row.value / people)} {row.unit}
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
                    : paymentMethod === "fail"
                      ? "결제 실패 테스트"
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

      {/* 푸터 */}
      <footer className="mt-16 border-t border-gray-200 py-8 text-center text-sm text-gray-400">
        <p>팀 도우너즈 · 영양성분 출처 · 문의</p>
      </footer>
    </main>
  );
}
