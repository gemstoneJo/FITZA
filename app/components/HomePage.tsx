"use client";

import type { FormEvent, ReactNode } from "react";
import type { PizzaVariant } from "../types/pizza";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { getCart, saveCart } from "../../lib/cart";
import { getMemberCart, mergeGuestCart } from "../cart/actions";
import { createClient } from "@/lib/supabase/client";
import pizzaData from "../../data/Pizza.json";
import type { BadgeRule } from "@/lib/types";
import { getMatchedBadges } from "@/lib/badgeMatch";

const ITEMS_PER_PAGE = 3;
const MAX_COMPARE = 3;
const GUEST_COMPARE_STORAGE_KEY = "fitza-compare-guest";
const COMPARE_STORAGE_PREFIX = "fitza-compare-";
const MAX_RECENT = 10;
const RECENT_STORAGE_PREFIX = "fitza-recently-viewed-";

// 영양정보 소수점 반올림
function formatNutrition(value: number | null | undefined): string {
  return value != null ? Math.round(value).toLocaleString("ko-KR") : "-";
}

const PIZZA_SCHOOL_URL = "http://pizzaschool.net/";
const NO_MORE_PIZZA_URL = "https://nomorepizza.co.kr/";
const DOMINO_PIZZA_URL = "https://web.dominos.co.kr/main";

export default function HomePage({
  authMenu,
  badgeRules,
  soldOutIds,
}: {
  authMenu?: ReactNode;
  badgeRules: BadgeRule[];
  soldOutIds: string[];
}) {
  const router = useRouter();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [brand, setBrand] = useState("전체 브랜드");
  const [category, setCategory] = useState("전체 메뉴");
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareLoaded, setCompareLoaded] = useState(false);
  const [compareStorageKey, setCompareStorageKey] = useState(
    GUEST_COMPARE_STORAGE_KEY,
  );

  // 비교담기에서 상품별로 선택한 사이즈·도우 variant ID
  const [compareVariantIds, setCompareVariantIds] = useState<
    Record<string, string>
  >({});

  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [recentLoaded, setRecentLoaded] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);

  const [cartCount, setCartCount] = useState(0);

  const cartSyncPromise = useRef<Promise<void> | null>(null);
  const recentRequestId = useRef(0);
  const compareRequestId = useRef(0);

  const products = pizzaData.items;

  const brands = Array.from(new Set(products.map((pizza) => pizza.brand)));

  const categories = Array.from(
    new Set(products.map((pizza) => pizza.category)),
  );

  // 장바구니 클릭
  async function handleCartClick() {
    try {
      const supabase = createClient();

      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error) {
        console.error("로그인 상태 확인 실패:", error);
        alert("로그인 상태를 확인하지 못했습니다. 다시 시도해 주세요.");
        return;
      }

      if (session?.user) {
        router.push("/cart");
        return;
      }

      const shouldLogin = window.confirm(
        "장바구니는 로그인 후 이용할 수 있습니다.\n로그인하시겠습니까?",
      );

      if (shouldLogin) {
        router.push("/login?next=/cart");
      }
    } catch (error) {
      console.error("장바구니 이동 실패:", error);
      alert("장바구니로 이동하지 못했습니다. 다시 시도해 주세요.");
    }
  }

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
  async function loadRecentProducts(userId?: string | null) {
    const requestId = ++recentRequestId.current;
    setRecentLoaded(false);

    try {
      let currentUserId = userId;

      if (currentUserId === undefined) {
        const supabase = createClient();

        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        currentUserId = error ? null : (user?.id ?? null);
      }

      if (requestId !== recentRequestId.current) return;

      const storageKey = currentUserId
        ? `${RECENT_STORAGE_PREFIX}${currentUserId}`
        : "fitza-recently-viewed-guest";

      const saved = localStorage.getItem(storageKey);
      let validIds: string[] = [];

      if (saved) {
        const parsed: unknown = JSON.parse(saved);

        if (Array.isArray(parsed)) {
          validIds = parsed.filter(
            (id): id is string =>
              typeof id === "string" &&
              products.some((pizza) => pizza.id === id),
          );
        }
      }

      if (requestId !== recentRequestId.current) return;

      setRecentIds(Array.from(new Set(validIds)).slice(0, MAX_RECENT));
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
  async function loadCompareProducts(userId?: string | null) {
    const requestId = ++compareRequestId.current;
    setCompareLoaded(false);

    let storageKey = GUEST_COMPARE_STORAGE_KEY;

    try {
      const oldCompareIds = localStorage.getItem("fitza-compare");

      if (
        oldCompareIds !== null &&
        localStorage.getItem(GUEST_COMPARE_STORAGE_KEY) === null
      ) {
        localStorage.setItem(GUEST_COMPARE_STORAGE_KEY, oldCompareIds);
      }

      if (oldCompareIds !== null) {
        localStorage.removeItem("fitza-compare");
      }

      let currentUserId = userId;

      if (currentUserId === undefined) {
        const supabase = createClient();

        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        currentUserId = error ? null : (user?.id ?? null);
      }

      if (requestId !== compareRequestId.current) return;

      storageKey = currentUserId
        ? `${COMPARE_STORAGE_PREFIX}${currentUserId}`
        : GUEST_COMPARE_STORAGE_KEY;

      const saved = localStorage.getItem(storageKey);
      let validIds: string[] = [];

      if (saved) {
        const parsed: unknown = JSON.parse(saved);

        if (Array.isArray(parsed)) {
          validIds = parsed.filter(
            (id): id is string =>
              typeof id === "string" &&
              products.some((pizza) => pizza.id === id),
          );
        }
      }

      if (requestId !== compareRequestId.current) return;

      setCompareStorageKey(storageKey);
      setCompareIds(Array.from(new Set(validIds)).slice(0, MAX_COMPARE));
      setCompareLoaded(true);
    } catch (error) {
      console.error("비교 상품 불러오기 실패:", error);

      if (requestId === compareRequestId.current) {
        setCompareStorageKey(storageKey);
        setCompareIds([]);
        setCompareLoaded(true);
      }
    }
  }

  // 비교 상품 저장
  useEffect(() => {
    if (!compareLoaded) return;

    localStorage.setItem(compareStorageKey, JSON.stringify(compareIds));
  }, [compareIds, compareLoaded, compareStorageKey]);

  // 최초 접속 시 비교 상품 불러오기
  useEffect(() => {
    void loadCompareProducts();
  }, [products]);

  // 최근 본 상품 및 로그인 상태 변경 감지
  useEffect(() => {
    const supabase = createClient();

    const handleRecentUpdate = () => {
      void loadRecentProducts();
    };

    void loadRecentProducts();

    window.addEventListener("recently-viewed-updated", handleRecentUpdate);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN") {
        const userId = session?.user.id ?? null;

        setRecentOpen(false);
        void loadRecentProducts(userId);
        void loadCompareProducts(userId);
        return;
      }

      if (event === "SIGNED_OUT") {
        setRecentOpen(false);
        void loadRecentProducts(null);
        void loadCompareProducts(null);
        window.dispatchEvent(new Event("cart-updated"));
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

      const storageKey =
        !error && user
          ? `${RECENT_STORAGE_PREFIX}${user.id}`
          : "fitza-recently-viewed-guest";

      localStorage.removeItem(storageKey);
      setRecentIds([]);
    } catch (error) {
      console.error("최근 본 상품 기록 삭제 실패:", error);
    }
  }

  // 검색
  function handleMenuSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  // 비교 상품 추가 및 제거
  function toggleCompare(id: string) {
    setCompareIds((current) => {
      if (current.includes(id)) {
        setCompareVariantIds((previous) => {
          const next = { ...previous };
          delete next[id];
          return next;
        });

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
    setCompareVariantIds({});
  }

  const compareProducts = products.filter((pizza) =>
    compareIds.includes(pizza.id),
  );

  // 비교 상품별 현재 선택된 variant 가져오기
  function getCompareVariant(pizza: (typeof products)[number]) {
    const selectedId = compareVariantIds[pizza.id];

    return (pizza.variants.find((item) => item.id === selectedId) ??
      pizza.variants.find((item) => item.id === pizza.default_variant_id) ??
      pizza.variants[0]) as PizzaVariant | undefined;
  }

  // 비교 상품의 사이즈·도우 변경
  function handleCompareVariantChange(pizzaId: string, variantId: string) {
    setCompareVariantIds((current) => ({
      ...current,
      [pizzaId]: variantId,
    }));
  }

  const recentProducts = recentIds
    .map((id) => products.find((pizza) => pizza.id === id))
    .filter((pizza) => pizza !== undefined);

  // 상품 필터 및 정렬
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
    <div className="fitza-page">
      <header className="fitza-header">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <Link href="/" className="fitza-brand text-3xl font-bold">
            FITZA
          </Link>

          <nav className="flex flex-wrap items-center gap-5 text-sm">
            <Link href="/">메뉴</Link>
            <a href="#brands">브랜드 비교</a>
            <Link href="/brands">브랜드 영양 비교</Link>
          </nav>

          <form action="/search" method="GET">
            <input
              type="text"
              name="q"
              placeholder="메뉴 이름 검색"
              className="fitza-control w-40 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="fitza-button fitza-primary ml-2 px-3 py-2 text-sm"
            >
              검색
            </button>
          </form>

          <div className="flex items-center gap-4 text-sm">
            {/* 최근 본 상품 */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  void loadRecentProducts();
                  setRecentOpen((current) => !current);
                }}
                className="fitza-button relative flex items-center gap-2 px-3 py-2"
                aria-expanded={recentOpen}
              >
                <span className="text-lg" aria-hidden="true">
                  🕘
                </span>

                <span>최근 본 상품</span>

                <span className="fitza-pill px-2 py-0.5 text-xs">
                  {recentProducts.length}
                </span>
              </button>

              {recentOpen && (
                <div className="fitza-card absolute right-0 top-full z-50 mt-3 w-80 p-4 shadow-xl">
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
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden bg-gray-100 text-xs text-gray-400">
                              {pizza.image_url?.trim() ? (
                                <Image
                                  src={pizza.image_url}
                                  alt={pizza.name}
                                  width={64}
                                  height={64}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <span>이미지 없음</span>
                              )}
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
                      className="fitza-button mt-4 w-full py-2 text-sm"
                    >
                      최근 본 상품 기록 비우기
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCartClick}
              className="relative flex items-center gap-2"
            >
              <span>장바구니</span>

              {cartCount > 0 && (
                <span className="fitza-pill flex h-5 min-w-5 items-center justify-center px-1 text-xs font-bold">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </button>

            {authMenu}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <section className="fitza-card grid min-h-72 grid-cols-1 overflow-hidden lg:grid-cols-[33%_67%]">
          <div className="flex flex-col justify-center gap-5 p-8 md:p-12">
            <h2 className="fitza-brand text-3xl font-bold">
              맛은 취향대로,
              <br /> 영양은 한눈에
            </h2>
            <p className="leading-7 text-gray-600">
              브랜드부터 토핑까지 취향에 맞게 고르고, <br />
              달라지는 가격과 영양성분을 비교해 보세요.
            </p>
          </div>

          <div className="fitza-hero-media flex items-center justify-center overflow-hidden">
            <Image
              src="/images/fitza-hero.png"
              alt="페퍼로니 토핑 추가 전후 영양성분 비교"
              width={1817}
              height={866}
              className="h-auto w-full"
              priority
            />
          </div>
        </section>

        {/* 메뉴 검색 및 필터 */}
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
                className="fitza-control h-12 w-64 px-3 text-sm"
              />

              <button
                type="submit"
                className="fitza-button fitza-primary h-12 px-6 text-sm"
              >
                [검색]
              </button>
            </form>

            <div className="relative">
              <select
                value={brand}
                onChange={(e) => changeBrand(e.target.value)}
                className="fitza-control h-12 w-36 appearance-none px-4 pr-10 text-sm"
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
                className="fitza-control h-12 w-28 appearance-none px-4 pr-10 text-sm"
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

            <div className="ml-auto flex h-12 gap-2">
              <button
                type="button"
                onClick={() => changeSort("popular")}
                className={`fitza-button px-5 text-sm ${
                  sort === "popular" ? "fitza-active" : ""
                }`}
              >
                인기순
              </button>

              <button
                type="button"
                onClick={() => changeSort("high")}
                className={`fitza-button px-5 text-sm ${
                  sort === "high" ? "fitza-active" : ""
                }`}
              >
                가격 높은순
              </button>

              <button
                type="button"
                onClick={() => changeSort("low")}
                className={`fitza-button px-5 text-sm ${
                  sort === "low" ? "fitza-active" : ""
                }`}
              >
                가격 낮은순
              </button>
            </div>
          </div>
        </section>

        {/* 인기 메뉴 */}
        <section id="popular" className="my-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-2xl font-bold">
              {search ? "검색 결과" : "인기 메뉴"}
            </h2>

            {sort === "popular" && (
              <p className="text-sm text-gray-500">
                판매 수량 기준 · 가격은 한 판, 열량은 한 조각 기준
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
            {visibleProducts.map((pizza) => {
              const variant = pizza.variants.find(
                (item) => item.id === pizza.default_variant_id,
              ) as PizzaVariant | undefined;

              const sliceCount = variant?.source_total_slices || 8;

              const kcal = variant
                ? Math.round(variant.whole.kcal / sliceCount)
                : 0;

              const sodium = variant
                ? Math.round(variant.whole.sodium_mg / sliceCount)
                : 0;

              const isCompared = compareIds.includes(pizza.id);
              const isSoldOut = soldOutIds.includes(pizza.id);

              return (
                <article key={pizza.id} className="fitza-card p-4">
                  {/* 상품 이미지 */}
                  <Link
                    href={`/menu/${pizza.id}`}
                    className="fitza-image relative mb-4 flex aspect-square items-center justify-center overflow-hidden text-gray-400"
                    aria-label={`${pizza.name} 상세 페이지`}
                  >
                    {pizza.image_url?.trim() ? (
                      <Image
                        src={pizza.image_url}
                        alt={pizza.name}
                        width={500}
                        height={500}
                        className={`h-full w-full object-contain transition-transform duration-200 hover:scale-105 ${
                          isSoldOut ? "opacity-50 grayscale" : ""
                        }`}
                      />
                    ) : (
                      <span className="text-sm">이미지 준비 중</span>
                    )}
                    {isSoldOut && (
                      <span className="absolute rounded-full bg-black/70 px-5 py-2 font-bold text-white">
                        품절
                      </span>
                    )}
                  </Link>

                  <div className="mb-3 flex gap-2 text-xs">
                    <span className="fitza-tag px-2 py-1">영양 정보</span>
                    <span className="fitza-tag px-2 py-1">메뉴 비교</span>
                    {variant &&
                      getMatchedBadges(variant.whole, badgeRules).map(
                        (rule) => (
                          <span
                            key={rule.badge}
                            className="fitza-badge px-2 py-1"
                          >
                            {rule.label}
                          </span>
                        ),
                      )}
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

                  <div className="fitza-divider mt-4 border-t pt-3 text-sm text-gray-600">
                    <p>1조각 기준 열량: {kcal.toLocaleString("ko-KR")} kcal</p>
                    <p>
                      1조각 기준 나트륨: {sodium.toLocaleString("ko-KR")} mg
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleCompare(pizza.id)}
                    className={`fitza-button mt-4 w-full px-4 py-3 text-sm ${
                      isCompared ? "fitza-active" : ""
                    }`}
                  >
                    {isCompared ? "비교담기 취소" : "비교담기"}
                  </button>
                </article>
              );
            })}
          </div>

          {visibleProducts.length === 0 && (
            <p className="fitza-card p-10 text-center text-gray-500">
              검색 결과가 없습니다.
            </p>
          )}

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              <button
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                className="fitza-button px-4 py-2 disabled:opacity-30"
              >
                이전
              </button>

              {pageNumbers.map((number) => (
                <button
                  key={number}
                  onClick={() => setPage(number)}
                  className={`fitza-button px-4 py-2 ${
                    page === number ? "fitza-active" : ""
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
                className="fitza-button px-4 py-2 disabled:opacity-30"
              >
                다음
              </button>
            </div>
          )}
        </section>

        {/* 최근 본 상품 */}
        {recentLoaded && (
          <section
            id="recent-products"
            className="fitza-divider my-14 border-t pt-10"
          >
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
                  className="fitza-button px-4 py-2 text-sm"
                >
                  기록 비우기
                </button>
              )}
            </div>

            {recentProducts.length === 0 ? (
              <p className="fitza-empty p-8 text-center text-gray-500">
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
                      className="fitza-card fitza-card-link p-4 transition"
                    >
                      <div className="fitza-image mb-4 flex aspect-square items-center justify-center overflow-hidden text-sm text-gray-400">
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

                      <p className="text-sm text-gray-500">{pizza.brand}</p>

                      <h3 className="mt-1 font-bold">{pizza.name}</h3>

                      <p className="mt-3 font-semibold">
                        {variant?.price.toLocaleString("ko-KR") ?? "-"}원
                      </p>

                      <p className="fitza-link mt-3 text-sm">
                        상품 다시 보기 →
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 비교하기 */}
        <section id="comparison" className="fitza-card my-14 p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">비교담기</h2>
              <p className="mt-2 text-sm text-gray-500">
                상품을 최대 3개까지 선택할 수 있습니다.
              </p>
              <p className="mt-1 text-xs text-gray-400">
                영양정보는 토핑을 제외한 피자 한 판 기준입니다.
              </p>
            </div>

            <span className="text-sm font-semibold">
              {compareIds.length} / {MAX_COMPARE}개 선택
            </span>
          </div>

          {compareProducts.length === 0 ? (
            <p className="fitza-empty p-8 text-center text-gray-500">
              비교할 상품을 담아주세요.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="fitza-table w-full min-w-[600px] border-collapse text-sm">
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
                    {/* 브랜드 */}
                    <tr>
                      <td className="border p-3 font-semibold">브랜드</td>
                      {compareProducts.map((pizza) => (
                        <td key={pizza.id} className="border p-3 text-center">
                          {pizza.brand}
                        </td>
                      ))}
                    </tr>

                    {/* 사이즈 및 도우 선택 */}
                    <tr>
                      <td className="border p-3 font-semibold">
                        사이즈 / 도우
                      </td>

                      {compareProducts.map((pizza) => {
                        const selectedVariant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            <select
                              value={selectedVariant?.id ?? ""}
                              onChange={(e) =>
                                handleCompareVariantChange(
                                  pizza.id,
                                  e.target.value,
                                )
                              }
                              className="fitza-control w-full min-w-36 px-3 py-2 text-sm"
                              aria-label={`${pizza.name} 사이즈 및 도우 선택`}
                            >
                              {pizza.variants.map((variant) => (
                                <option key={variant.id} value={variant.id}>
                                  {variant.size} - {variant.option}
                                </option>
                              ))}
                            </select>
                          </td>
                        );
                      })}
                    </tr>

                    {/* 가격 */}
                    <tr>
                      <td className="border p-3 font-semibold">가격</td>
                      {compareProducts.map((pizza) => {
                        const variant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.price.toLocaleString("ko-KR") ?? "-"}원
                          </td>
                        );
                      })}
                    </tr>

                    {/* 총중량 */}
                    <tr>
                      <td className="border p-3 font-semibold">총중량</td>
                      {compareProducts.map((pizza) => {
                        const variant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.total_weight_g != null
                              ? `${formatNutrition(variant.total_weight_g)} g`
                              : "-"}
                          </td>
                        );
                      })}
                    </tr>

                    {/* 열량 */}
                    <tr>
                      <td className="border p-3 font-semibold">열량</td>
                      {compareProducts.map((pizza) => {
                        const variant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.whole.kcal != null
                              ? `${formatNutrition(variant.whole.kcal)} kcal`
                              : "-"}
                          </td>
                        );
                      })}
                    </tr>

                    {/* 탄수화물 */}
                    <tr>
                      <td className="border p-3 font-semibold">탄수화물</td>
                      {compareProducts.map((pizza) => {
                        const variant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.whole.carbs_g != null
                              ? `${formatNutrition(variant.whole.carbs_g)} g`
                              : "-"}
                          </td>
                        );
                      })}
                    </tr>

                    {/* 단백질 */}
                    <tr>
                      <td className="border p-3 font-semibold">단백질</td>
                      {compareProducts.map((pizza) => {
                        const variant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.whole.protein_g != null
                              ? `${formatNutrition(variant.whole.protein_g)} g`
                              : "-"}
                          </td>
                        );
                      })}
                    </tr>

                    {/* 총지방 */}
                    <tr>
                      <td className="border p-3 font-semibold">총지방</td>
                      {compareProducts.map((pizza) => {
                        const variant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.whole.fat_g != null
                              ? `${formatNutrition(variant.whole.fat_g)} g`
                              : "-"}
                          </td>
                        );
                      })}
                    </tr>

                    {/* 당류 */}
                    <tr>
                      <td className="border p-3 font-semibold">당류</td>
                      {compareProducts.map((pizza) => {
                        const variant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.whole.sugar_g != null
                              ? `${formatNutrition(variant.whole.sugar_g)} g`
                              : "-"}
                          </td>
                        );
                      })}
                    </tr>

                    {/* 포화지방 */}
                    <tr>
                      <td className="border p-3 font-semibold">포화지방</td>
                      {compareProducts.map((pizza) => {
                        const variant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.whole.saturated_fat_g != null
                              ? `${formatNutrition(variant.whole.saturated_fat_g)} g`
                              : "-"}
                          </td>
                        );
                      })}
                    </tr>

                    {/* 나트륨 */}
                    <tr>
                      <td className="border p-3 font-semibold">나트륨</td>
                      {compareProducts.map((pizza) => {
                        const variant = getCompareVariant(pizza);

                        return (
                          <td key={pizza.id} className="border p-3 text-center">
                            {variant?.whole.sodium_mg != null
                              ? `${formatNutrition(variant.whole.sodium_mg)} mg`
                              : "-"}
                          </td>
                        );
                      })}
                    </tr>

                    {/* 상품 제거 */}
                    <tr>
                      <td className="border p-3 font-semibold">상품 제거</td>
                      {compareProducts.map((pizza) => (
                        <td key={pizza.id} className="border p-3 text-center">
                          <button
                            type="button"
                            onClick={() => toggleCompare(pizza.id)}
                            className="fitza-button px-3 py-2"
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
                  className="fitza-button px-5 py-3 text-sm"
                >
                  비교담기 전체 비우기
                </button>
              </div>
            </>
          )}
        </section>

        {/* 신상품 */}
        <section
          id="new-products"
          className="fitza-divider my-14 border-t pt-10"
        >
          <h2 className="mb-6 text-2xl font-bold">신상품</h2>
          <div className="fitza-card p-8 text-center text-gray-500">
            신상품으로 분류할 상품 데이터 기준을 연결할 예정입니다.
          </div>
        </section>

        {/* 브랜드 */}
        <section id="brands" className="fitza-divider my-12 border-y py-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex flex-wrap gap-6 font-semibold">
              {brands.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleBrandClick(item)}
                  className={`hover:underline ${
                    brand === item ? "fitza-link" : ""
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="fitza-footer">
        <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-gray-600">
          <p className="font-bold text-black">FITZA</p>
          <p className="mt-3">팀 도우너즈 · 영양성분 출처 · 문의</p>
        </div>
      </footer>
    </div>
  );
}
