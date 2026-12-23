"use client";

import type { FormEvent, ReactNode } from "react";
import type { PizzaVariant } from "../types/pizza";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { getCart, saveCart } from "../../lib/cart";
import { getMemberCart, mergeGuestCart } from "../cart/actions";
import { createClient } from "@/lib/supabase/client";
import pizzaData from "../../data/Pizza.json";
import Image from "next/image";

const ITEMS_PER_PAGE = 3;
const MAX_COMPARE = 3;
const COMPARE_STORAGE_KEY = "fitza-compare";
const MAX_RECENT = 10;
const RECENT_STORAGE_PREFIX = "fitza-recently-viewed-";

const PIZZA_SCHOOL_URL = "http://pizzaschool.net/";
const NO_MORE_PIZZA_URL = "https://nomorepizza.co.kr/";
const DOMINO_PIZZA_URL = "https://web.dominos.co.kr/main";

export default function HomePage({ authMenu }: { authMenu?: ReactNode }) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [brand, setBrand] = useState("전체 브랜드");
  const [category, setCategory] = useState("전체 메뉴");
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareLoaded, setCompareLoaded] = useState(false);

  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [recentLoaded, setRecentLoaded] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);

  // 장바구니 개수
  const [cartCount, setCartCount] = useState(0);

  // 장바구니 동기화 중복 실행 방지
  const cartSyncPromise = useRef<Promise<void> | null>(null);

  // 최근 본 상품 비동기 조회 순서 관리
  const recentRequestId = useRef(0);

  const products = pizzaData.items;

  const brands = Array.from(new Set(products.map((pizza) => pizza.brand)));

  const categories = Array.from(
    new Set(products.map((pizza) => pizza.category)),
  );

  // 장바구니 개수 불러오기 및 비회원 장바구니 병합
  useEffect(() => {
    let isMounted = true;

    async function updateCartCount() {
      try {
        if (!cartSyncPromise.current) {
          const task = (async () => {
            const memberCart = await getMemberCart();

            if (memberCart === null) return;

            const guestCart = getCart();

            if (guestCart.length === 0) return;

            const success = await mergeGuestCart(guestCart);

            if (success) {
              saveCart([]);
              console.log("비회원 장바구니 병합 성공");
            } else {
              console.error("비회원 장바구니 병합 실패");
            }
          })();

          cartSyncPromise.current = task;

          try {
            await task;
          } finally {
            if (cartSyncPromise.current === task) {
              cartSyncPromise.current = null;
            }
          }
        } else {
          await cartSyncPromise.current;
        }

        const memberCart = await getMemberCart();

        if (!isMounted) return;

        if (memberCart !== null) {
          const totalCount = memberCart.cart.reduce(
            (total, item) => total + item.pizzaQuantity,
            0,
          );

          setCartCount(totalCount);
        } else {
          const cart = getCart();

          const totalCount = cart.reduce(
            (total, item) => total + item.pizzaQuantity,
            0,
          );

          setCartCount(totalCount);
        }
      } catch (error) {
        console.error("장바구니 조회 및 병합 실패:", error);

        if (isMounted) {
          setCartCount(0);
        }
      }
    }

    updateCartCount();

    window.addEventListener("cart-updated", updateCartCount);
    window.addEventListener("focus", updateCartCount);

    return () => {
      isMounted = false;
      window.removeEventListener("cart-updated", updateCartCount);
      window.removeEventListener("focus", updateCartCount);
    };
  }, []);

  // 최근 본 상품 불러오기
  async function loadRecentProducts() {
    const requestId = ++recentRequestId.current;

    try {
      const supabase = createClient();

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      // 더 최근에 시작된 조회가 있다면 이전 조회 결과 무시
      if (requestId !== recentRequestId.current) return;

      // 로그아웃 상태라면 최근 본 상품 표시하지 않음
      if (error || !user) {
        setRecentIds([]);
        return;
      }

      // 로그인한 계정의 최근 본 상품만 불러오기
      const storageKey = `${RECENT_STORAGE_PREFIX}${user.id}`;
      const saved = localStorage.getItem(storageKey);

      if (saved) {
        const parsed: unknown = JSON.parse(saved);

        if (Array.isArray(parsed)) {
          const validIds = parsed.filter(
            (id): id is string =>
              typeof id === "string" &&
              products.some((pizza) => pizza.id === id),
          );

          const uniqueIds = Array.from(new Set(validIds));

          setRecentIds(uniqueIds.slice(0, MAX_RECENT));
        } else {
          setRecentIds([]);
        }
      } else {
        setRecentIds([]);
      }
    } catch (error) {
      console.error("최근 본 상품 불러오기 실패:", error);

      if (requestId === recentRequestId.current) {
        setRecentIds([]);
      }
    } finally {
      if (requestId === recentRequestId.current) {
        setRecentLoaded(true);
      }
    }
  }

  // 비교 상품 불러오기
  useEffect(() => {
    try {
      const saved = localStorage.getItem(COMPARE_STORAGE_KEY);

      if (saved) {
        const parsed: unknown = JSON.parse(saved);

        if (Array.isArray(parsed)) {
          const validIds = parsed.filter(
            (id): id is string =>
              typeof id === "string" &&
              products.some((pizza) => pizza.id === id),
          );

          setCompareIds(validIds.slice(0, MAX_COMPARE));
        }
      }
    } catch {
      localStorage.removeItem(COMPARE_STORAGE_KEY);
    }

    setCompareLoaded(true);
  }, [products]);

  // 비교 상품 저장
  useEffect(() => {
    if (!compareLoaded) return;

    localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(compareIds));
  }, [compareIds, compareLoaded]);

  // 최근 본 상품 및 로그인 상태 변경 감지
  useEffect(() => {
    const handleRecentUpdate = () => {
      void loadRecentProducts();
    };

    // 최초 실행: 현재 로그인 상태의 최근 본 상품 불러오기
    // INITIAL_SESSION은 기록을 삭제하지 않고 기존 기록을 유지함
    void loadRecentProducts();

    window.addEventListener("recently-viewed-updated", handleRecentUpdate);

    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // 로그아웃하면 모든 계정의 최근 본 상품 기록 초기화
      if (event === "SIGNED_OUT") {
        recentRequestId.current += 1;

        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);

          if (key?.startsWith(RECENT_STORAGE_PREFIX)) {
            localStorage.removeItem(key);
          }
        }

        localStorage.removeItem("fitza-recently-viewed-guest");

        setRecentIds([]);
        setRecentLoaded(true);
        setRecentOpen(false);

        return;
      }

      // 새로 로그인하면 해당 계정의 이전 기록을 초기화
      if (event === "SIGNED_IN" && session?.user) {
        recentRequestId.current += 1;

        const storageKey = `${RECENT_STORAGE_PREFIX}${session.user.id}`;

        localStorage.removeItem(storageKey);

        setRecentIds([]);
        setRecentLoaded(true);
        setRecentOpen(false);

        return;
      }

      // 최초 세션 확인 및 토큰 갱신에서는 기록을 삭제하지 않음
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") {
        return;
      }

      // 로그인 사용자의 정보 변경 등 다른 인증 이벤트에서는
      // 현재 계정의 최근 본 상품을 다시 불러옴
      if (session?.user) {
        void loadRecentProducts();
      } else {
        recentRequestId.current += 1;
        setRecentIds([]);
        setRecentLoaded(true);
        setRecentOpen(false);
      }
    });

    return () => {
      window.removeEventListener("recently-viewed-updated", handleRecentUpdate);

      subscription.unsubscribe();
    };
  }, [products]);

  // 최근 본 상품 기록 비우기
  async function clearRecentProducts() {
    try {
      const supabase = createClient();

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        setRecentIds([]);
        return;
      }

      const storageKey = `${RECENT_STORAGE_PREFIX}${user.id}`;

      localStorage.removeItem(storageKey);
      setRecentIds([]);
    } catch (error) {
      console.error("최근 본 상품 기록 삭제 실패:", error);
    }
  }

  function handleMenuSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  function toggleCompare(id: string) {
    setCompareIds((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }

      if (current.length >= MAX_COMPARE) {
        alert("비교 상품은 최대 3개까지 담을 수 있습니다.");
        return current;
      }

      return [...current, id];
    });
  }

  function clearCompare() {
    setCompareIds([]);
  }

  const compareProducts = products.filter((pizza) =>
    compareIds.includes(pizza.id),
  );

  // 최근 본 상품 목록
  const recentProducts = recentIds
    .map((id) => products.find((pizza) => pizza.id === id))
    .filter((pizza) => pizza !== undefined);

  const filteredProducts = useMemo(() => {
    let result = products.filter((pizza) => {
      const matchesSearch = pizza.name
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesBrand = brand === "전체 브랜드" || pizza.brand === brand;

      const matchesCategory =
        category === "전체 메뉴" || pizza.category === category;

      return matchesSearch && matchesBrand && matchesCategory;
    });

    if (sort === "high") {
      result = [...result].sort((a, b) => {
        const priceA =
          a.variants.find((v) => v.id === a.default_variant_id)?.price ?? 0;

        const priceB =
          b.variants.find((v) => v.id === b.default_variant_id)?.price ?? 0;

        return priceB - priceA;
      });
    }

    if (sort === "low") {
      result = [...result].sort((a, b) => {
        const priceA =
          a.variants.find((v) => v.id === a.default_variant_id)?.price ?? 0;

        const priceB =
          b.variants.find((v) => v.id === b.default_variant_id)?.price ?? 0;

        return priceA - priceB;
      });
    }

    return result;
  }, [products, search, brand, category, sort]);

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE);

  const visibleProducts = filteredProducts.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE,
  );

  const pageNumbers = Array.from(
    { length: Math.min(3, totalPages) },
    (_, index) => {
      const startPage = Math.min(
        Math.max(1, page - 1),
        Math.max(1, totalPages - 2),
      );

      return startPage + index;
    },
  );

  function changeBrand(value: string) {
    setBrand(value);
    setPage(1);
  }

  function changeCategory(value: string) {
    setCategory(value);
    setPage(1);
  }

  function changeSort(value: string) {
    setSort(value);
    setPage(1);
  }

  // 브랜드 바로가기
  function handleBrandClick(item: string) {
    if (item === "피자스쿨") {
      window.open(PIZZA_SCHOOL_URL, "_blank", "noopener,noreferrer");
      return;
    }

    if (item === "노모어피자") {
      window.open(NO_MORE_PIZZA_URL, "_blank", "noopener,noreferrer");
      return;
    }

    if (item === "도미노피자") {
      window.open(DOMINO_PIZZA_URL, "_blank", "noopener,noreferrer");
      return;
    }

    changeBrand(item);

    document.getElementById("popular")?.scrollIntoView({
      behavior: "smooth",
    });
  }

  return (
    <div className="min-h-screen bg-white text-black">
      <header className="border-b">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <a href="/" className="text-3xl font-bold">
            FITZA
          </a>

          <nav className="flex flex-wrap items-center gap-5 text-sm">
            <a href="/">메뉴</a>
            <a href="#brands">브랜드 비교</a>
          </nav>

          <form action="/search" method="GET">
            <input
              type="text"
              name="q"
              placeholder="메뉴 이름 검색"
              className="w-40 border px-3 py-2 text-sm"
            />
            <button type="submit">검색</button>
          </form>

          <div className="flex items-center gap-4 text-sm">
            {/* 최근 본 상품 아이콘 및 팝업 */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  void loadRecentProducts();
                  setRecentOpen((current) => !current);
                }}
                className="relative flex items-center gap-2 rounded-md border px-3 py-2 hover:bg-gray-100"
                aria-expanded={recentOpen}
              >
                <span className="text-lg" aria-hidden="true">
                  🕘
                </span>
                <span>최근 본 상품</span>
                <span className="rounded-full bg-gray-900 px-2 py-0.5 text-xs text-white">
                  {recentProducts.length}
                </span>
              </button>

              {recentOpen && (
                <div className="absolute right-0 top-full z-50 mt-3 w-80 border bg-white p-4 shadow-xl">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-bold">최근 본 상품</h3>

                    <button
                      type="button"
                      onClick={() => setRecentOpen(false)}
                      className="text-xl text-gray-500 hover:text-black"
                      aria-label="닫기"
                    >
                      ×
                    </button>
                  </div>

                  {!recentLoaded ? (
                    <p className="py-6 text-center text-sm text-gray-500">
                      상품을 불러오는 중입니다.
                    </p>
                  ) : recentProducts.length === 0 ? (
                    <p className="py-8 text-center text-sm text-gray-500">
                      아직 최근 본 상품이 없습니다.
                    </p>
                  ) : (
                    <div className="max-h-80 space-y-3 overflow-y-auto">
                      {recentProducts.map((pizza) => {
                        const variant = pizza.variants.find(
                          (item) => item.id === pizza.default_variant_id,
                        );

                        return (
                          <Link
                            key={pizza.id}
                            href={`/menu/${pizza.id}`}
                            onClick={() => setRecentOpen(false)}
                            className="flex items-center gap-3 border-b pb-3 hover:bg-gray-50"
                          >
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center bg-gray-100 text-xs text-gray-400">
                              <Image
                                src={pizza.image_url}
                                alt={pizza.name}
                                width={64}
                                height={64}
                                className="h-full w-full object-contain"
                              />
                            </div>

                            <div className="min-w-0">
                              <p className="text-xs text-gray-500">
                                {pizza.brand}
                              </p>
                              <p className="mt-1 truncate font-semibold">
                                {pizza.name}
                              </p>
                              <p className="mt-1 text-sm">
                                {variant?.price.toLocaleString("ko-KR") ?? "-"}
                                원
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}

                  {recentProducts.length > 0 && (
                    <button
                      type="button"
                      onClick={clearRecentProducts}
                      className="mt-4 w-full border py-2 text-sm hover:bg-gray-100"
                    >
                      최근 본 상품 기록 비우기
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 장바구니 및 개수 배지 */}
            <Link href="/cart" className="relative flex items-center gap-2">
              <span>장바구니</span>

              {cartCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-500 px-1 text-xs font-bold text-white">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>

            {authMenu}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-6">
          <p className="text-sm text-gray-500">화면: 메인</p>
          <h1 className="mt-2 text-2xl font-bold">메인</h1>
        </div>

        <section className="grid min-h-72 grid-cols-1 border md:grid-cols-2">
          <div className="flex flex-col justify-center gap-5 p-8 md:p-12">
            <h2 className="text-3xl font-bold">나에게 가장 잘 맞는 한 판</h2>
            <p className="leading-7 text-gray-600">
              피자를 고르고 토핑에 따라 바뀌는 가격과 영양을 비교해 보세요.
            </p>
          </div>

          <div className="flex min-h-64 items-center justify-center border-t bg-gray-100 text-gray-500 md:border-l md:border-t-0">
            피자 한 판과 영양 그래프 이미지 영역
          </div>
        </section>

        <section className="my-10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="whitespace-nowrap text-sm font-semibold">
              메뉴 검색
            </span>

            <form
              onSubmit={handleMenuSearch}
              className="flex flex-wrap items-center gap-3"
            >
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="메뉴 이름"
                className="h-12 w-64 border border-gray-300 px-3 text-sm"
              />

              <button
                type="submit"
                className="h-12 rounded-md bg-gray-900 px-6 text-sm text-white"
              >
                [검색]
              </button>
            </form>

            <div className="relative">
              <select
                value={brand}
                onChange={(e) => changeBrand(e.target.value)}
                className="h-12 w-36 appearance-none border border-gray-300 bg-white px-4 pr-10 text-sm"
              >
                <option value="전체 브랜드">전체 브랜드</option>
                {brands.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs">
                ▼
              </span>
            </div>

            <div className="relative">
              <select
                value={category}
                onChange={(e) => changeCategory(e.target.value)}
                className="h-12 w-28 appearance-none border border-gray-300 bg-white px-4 pr-10 text-sm"
              >
                <option value="전체 메뉴">전체 메뉴</option>
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs">
                ▼
              </span>
            </div>

            <div className="ml-auto flex h-12">
              <button
                type="button"
                onClick={() => changeSort("popular")}
                className={`border px-5 text-sm ${
                  sort === "popular"
                    ? "bg-gray-900 text-white"
                    : "bg-white text-gray-700"
                }`}
              >
                인기순
              </button>

              <button
                type="button"
                onClick={() => changeSort("high")}
                className={`border-y border-r px-5 text-sm ${
                  sort === "high"
                    ? "bg-gray-900 text-white"
                    : "bg-white text-gray-700"
                }`}
              >
                가격 높은순
              </button>

              <button
                type="button"
                onClick={() => changeSort("low")}
                className={`rounded-r-md border-y border-r px-5 text-sm ${
                  sort === "low"
                    ? "bg-gray-900 text-white"
                    : "bg-white text-gray-700"
                }`}
              >
                가격 낮은순
              </button>
            </div>
          </div>
        </section>

        <section id="popular" className="my-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-2xl font-bold">
              {search ? "검색 결과" : "인기 메뉴"}
            </h2>

            <p className="text-sm text-gray-500">
              판매 수량 기준 · 가격은 한 판, 열량은 한 조각 기준
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
            {visibleProducts.map((pizza) => {
              const variant = pizza.variants.find(
                (item) => item.id === pizza.default_variant_id,
              ) as PizzaVariant | undefined;

              const sliceCount = variant?.source_total_slices || 1;

              const kcal = variant
                ? Math.round(variant.whole.kcal / sliceCount)
                : 0;

              const sodium = variant
                ? Math.round(variant.whole.sodium_mg / sliceCount)
                : 0;

              const isCompared = compareIds.includes(pizza.id);

              return (
                <article key={pizza.id} className="border p-4">
                  <Link
                    href={`/menu/${pizza.id}`}
                    className="mb-4 flex aspect-square items-center justify-center bg-gray-100 text-gray-400 hover:bg-gray-200"
                  >
                    <Image
                      src={pizza.image_url}
                      alt={pizza.name}
                      width={400}
                      height={400}
                      className="h-full w-full object-contain"
                    />
                  </Link>

                  <div className="mb-3 flex gap-2 text-xs">
                    <span className="border px-2 py-1">영양 정보</span>
                    <span className="border px-2 py-1">메뉴 비교</span>
                  </div>

                  <h3 className="text-lg font-bold">
                    <Link
                      href={`/menu/${pizza.id}`}
                      className="hover:underline"
                    >
                      {pizza.name}
                    </Link>
                  </h3>

                  <p className="mt-2 text-sm text-gray-600">{pizza.brand}</p>

                  <p className="mt-3 font-semibold">
                    {variant?.price.toLocaleString("ko-KR") ?? "-"}원
                  </p>

                  <div className="mt-4 border-t pt-3 text-sm text-gray-600">
                    <p>1조각 기준 열량: {kcal.toLocaleString("ko-KR")} kcal</p>
                    <p>
                      1조각 기준 나트륨: {sodium.toLocaleString("ko-KR")} mg
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleCompare(pizza.id)}
                    className={`mt-4 w-full border px-4 py-3 text-sm ${
                      isCompared
                        ? "border-gray-900 bg-gray-900 text-white"
                        : "border-gray-300 bg-white text-black hover:bg-gray-100"
                    }`}
                  >
                    {isCompared ? "비교담기 취소" : "비교담기"}
                  </button>
                </article>
              );
            })}
          </div>

          {visibleProducts.length === 0 && (
            <p className="border p-10 text-center text-gray-500">
              검색 결과가 없습니다.
            </p>
          )}

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              <button
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                className="border px-4 py-2 disabled:opacity-30"
              >
                이전
              </button>

              {pageNumbers.map((number) => (
                <button
                  key={number}
                  onClick={() => setPage(number)}
                  className={`border px-4 py-2 ${
                    page === number ? "bg-black text-white" : ""
                  }`}
                >
                  {number}
                </button>
              ))}

              <button
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                disabled={page === totalPages}
                className="border px-4 py-2 disabled:opacity-30"
              >
                다음
              </button>
            </div>
          )}
        </section>

        {/* 최근 본 상품 */}
        {recentLoaded && (
          <section id="recent-products" className="my-14 border-t pt-10">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">최근 본 상품</h2>
                <p className="mt-2 text-sm text-gray-500">
                  최근 확인한 피자를 최대 {MAX_RECENT}개까지 보여줍니다.
                </p>
              </div>

              {recentProducts.length > 0 && (
                <button
                  type="button"
                  onClick={clearRecentProducts}
                  className="border px-4 py-2 text-sm hover:bg-gray-100"
                >
                  기록 비우기
                </button>
              )}
            </div>

            {recentProducts.length === 0 ? (
              <p className="border bg-gray-50 p-8 text-center text-gray-500">
                아직 최근 본 상품이 없습니다. 피자 메뉴를 선택해 보세요.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
                {recentProducts.map((pizza) => {
                  const variant = pizza.variants.find(
                    (item) => item.id === pizza.default_variant_id,
                  );

                  return (
                    <Link
                      key={pizza.id}
                      href={`/menu/${pizza.id}`}
                      className="border p-4 transition hover:bg-gray-50"
                    >
                      <div className="mb-4 flex aspect-square items-center justify-center bg-gray-100 text-sm text-gray-400">
                        <Image
                          src={pizza.image_url}
                          alt={pizza.name}
                          width={400}
                          height={400}
                          className="h-full w-full object-contain"
                        />
                      </div>

                      <p className="text-sm text-gray-500">{pizza.brand}</p>

                      <h3 className="mt-1 font-bold">{pizza.name}</h3>

                      <p className="mt-3 font-semibold">
                        {variant?.price.toLocaleString("ko-KR") ?? "-"}원
                      </p>

                      <p className="mt-3 text-sm text-orange-600">
                        상품 다시 보기 →
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <section id="comparison" className="my-14 border p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">비교담기</h2>
              <p className="mt-2 text-sm text-gray-500">
                상품을 최대 3개까지 선택할 수 있습니다.
              </p>
            </div>

            <span className="text-sm font-semibold">
              {compareIds.length} / {MAX_COMPARE}개 선택
            </span>
          </div>

          {compareProducts.length === 0 ? (
            <p className="border bg-gray-50 p-8 text-center text-gray-500">
              비교할 상품을 담아주세요.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="border p-3 text-left">항목</th>
                      {compareProducts.map((pizza) => (
                        <th key={pizza.id} className="border p-3 text-center">
                          {pizza.name}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    <tr>
                      <td className="border p-3 font-semibold">브랜드</td>
                      {compareProducts.map((pizza) => (
                        <td key={pizza.id} className="border p-3 text-center">
                          {pizza.brand}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="border p-3 font-semibold">가격</td>
                      {compareProducts.map((pizza) => {
                        const variant = pizza.variants.find(
                          (item) => item.id === pizza.default_variant_id,
                        );

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.price.toLocaleString("ko-KR") ?? "-"}원
                          </td>
                        );
                      })}
                    </tr>

                    <tr>
                      <td className="border p-3 font-semibold">1조각 열량</td>
                      {compareProducts.map((pizza) => {
                        const variant = pizza.variants.find(
                          (item) => item.id === pizza.default_variant_id,
                        ) as PizzaVariant | undefined;

                        const sliceCount = variant?.source_total_slices || 1;

                        const kcal = variant
                          ? Math.round(variant.whole.kcal / sliceCount)
                          : 0;

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {kcal.toLocaleString("ko-KR")} kcal
                          </td>
                        );
                      })}
                    </tr>

                    <tr>
                      <td className="border p-3 font-semibold">1조각 나트륨</td>
                      {compareProducts.map((pizza) => {
                        const variant = pizza.variants.find(
                          (item) => item.id === pizza.default_variant_id,
                        ) as PizzaVariant | undefined;

                        const slices = variant?.source_total_slices || 1;

                        const sodium = variant
                          ? Math.round(variant.whole.sodium_mg / slices)
                          : 0;

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {sodium.toLocaleString("ko-KR")} mg
                          </td>
                        );
                      })}
                    </tr>

                    <tr>
                      <td className="border p-3 font-semibold">상품 제거</td>
                      {compareProducts.map((pizza) => (
                        <td key={pizza.id} className="border p-3 text-center">
                          <button
                            type="button"
                            onClick={() => toggleCompare(pizza.id)}
                            className="border px-3 py-2 hover:bg-gray-100"
                          >
                            제거
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={clearCompare}
                  className="border px-5 py-3 text-sm hover:bg-gray-100"
                >
                  비교담기 전체 비우기
                </button>
              </div>
            </>
          )}
        </section>

        <section id="new-products" className="my-14 border-t pt-10">
          <h2 className="mb-6 text-2xl font-bold">신상품</h2>
          <div className="border p-8 text-center text-gray-500">
            신상품으로 분류할 상품 데이터 기준을 연결할 예정입니다.
          </div>
        </section>

        {/* 브랜드 바로가기 */}
        <section id="brands" className="my-12 border-y py-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex flex-wrap gap-6 font-semibold">
              {brands.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleBrandClick(item)}
                  className={`hover:underline ${
                    brand === item ? "text-blue-600" : "text-black"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            <a
              href="#comparison"
              className="border px-5 py-3 text-sm hover:bg-gray-100"
            >
              브랜드 영양 비교하기
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t bg-gray-50">
        <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-gray-600">
          <p className="font-bold text-black">FITZA</p>
          <p className="mt-3">팀 도우너즈 · 영양성분 출처 · 문의</p>
        </div>
      </footer>
    </div>
  );
}
