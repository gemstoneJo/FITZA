"use client";

import Link from "next/link";
import type { PizzaVariant } from "../types/pizza";
import { useEffect, useMemo, useState } from "react";
import pizzaData from "../../data/Pizza.json";
import Image from "next/image";
import type { BadgeRule } from "@/lib/types";
import { getMatchedBadges } from "@/lib/badgeMatch";

const ITEMS_PER_PAGE = 3;
const COMPARE_STORAGE_KEY = "fitza-compare";
const RECENT_STORAGE_KEY = "fitza-recently-viewed";
const MAX_RECENT = 10;

type Pizza = (typeof pizzaData.items)[number];

export default function SearchResults({
  initialQuery,
  badgeRules,
}: {
  initialQuery: string;
  badgeRules: BadgeRule[];
}) {
  const products = pizzaData.items;

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [search, setSearch] = useState(initialQuery);
  const [brand, setBrand] = useState("전체");
  const [category, setCategory] = useState("피자");
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [compareLoaded, setCompareLoaded] = useState(false);

  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [recentLoaded, setRecentLoaded] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);

  const [showComparison, setShowComparison] = useState(false);

  const brands = Array.from(new Set(products.map((pizza) => pizza.brand)));

  const categories = Array.from(
    new Set(products.map((pizza) => pizza.category)),
  );

  // 최근 본 상품 다시 불러오기
  function loadRecentProducts() {
    try {
      const saved = localStorage.getItem(RECENT_STORAGE_KEY);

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
      setRecentIds([]);
    }

    setRecentLoaded(true);
  }

  // 최근 본 상품 최초 불러오기 및 변경 이벤트 감지
  useEffect(() => {
    loadRecentProducts();

    window.addEventListener("recently-viewed-updated", loadRecentProducts);

    return () => {
      window.removeEventListener("recently-viewed-updated", loadRecentProducts);
    };
  }, [products]);

  // 최근 본 상품 기록 비우기
  function clearRecentProducts() {
    localStorage.removeItem(RECENT_STORAGE_KEY);
    setRecentIds([]);
    window.dispatchEvent(new Event("recently-viewed-updated"));
  }

  // 최근 본 상품 목록
  const recentProducts = recentIds
    .map((id) => products.find((pizza) => pizza.id === id))
    .filter((pizza) => pizza !== undefined);

  // 저장된 비교 목록 불러오기
  useEffect(() => {
    try {
      const saved = localStorage.getItem(COMPARE_STORAGE_KEY);

      if (saved) {
        const parsed: string[] = JSON.parse(saved);

        const validIds = parsed
          .filter((id) => products.some((pizza) => pizza.id === id))
          .slice(0, 3);

        setSelectedIds(validIds);
      }
    } catch {
      setSelectedIds([]);
    } finally {
      setCompareLoaded(true);
    }
  }, [products]);

  // 비교 목록 변경 시 저장
  useEffect(() => {
    if (!compareLoaded) return;

    localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(selectedIds));
  }, [selectedIds, compareLoaded]);

  // 검색 실행
  function handleSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  // 상품 필터 및 정렬
  const filteredProducts = useMemo(() => {
    let result = products.filter((pizza) => {
      const matchesSearch = pizza.name
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesBrand = brand === "전체" || pizza.brand === brand;

      const matchesCategory =
        category === "전체" || pizza.category === category;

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

  // 페이지 계산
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

  // 비교 목록 추가 및 제거
  function toggleCompare(id: string) {
    setSelectedIds((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }

      if (current.length >= 3) {
        alert("비교 메뉴는 최대 3개까지 담을 수 있습니다.");
        return current;
      }

      return [...current, id];
    });
  }

  const selectedProducts = products.filter((pizza) =>
    selectedIds.includes(pizza.id),
  );

  function getVariant(pizza: Pizza) {
    return pizza.variants.find((item) => item.id === pizza.default_variant_id);
  }

  function getNutrition(pizza: Pizza) {
    const variant = pizza.variants.find(
      (item) => item.id === pizza.default_variant_id,
    ) as PizzaVariant | undefined;

    const sliceCount = variant?.source_total_slices || 8;

    return {
      kcal: variant ? Math.round(variant.whole.kcal / sliceCount) : 0,
      sodium: variant ? Math.round(variant.whole.sodium_mg / sliceCount) : 0,
    };
  }

  return (
    <div className="fitza-page">
      {/* 헤더 */}
      <header className="fitza-header">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <Link href="/" className="fitza-brand text-3xl font-bold">
            FITZA
          </Link>

          <nav className="flex flex-wrap items-center gap-5 text-sm">
            <Link href="/">메뉴</Link>
            <Link href="/#brands">브랜드 비교</Link>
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
                  loadRecentProducts();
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
                <div className="fitza-card absolute right-0 top-full z-50 mt-3 w-80 max-w-[calc(100vw-2rem)] p-4 shadow-xl">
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
                        const variant = getVariant(pizza);

                        return (
                          <Link
                            key={pizza.id}
                            href={`/menu/${pizza.id}`}
                            onClick={() => setRecentOpen(false)}
                            className="fitza-divider flex items-center gap-3 border-b pb-3 hover:bg-gray-50"
                          >
                            <div className="fitza-image flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden text-xs text-gray-400">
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

            <Link href="/cart">장바구니</Link>
            <Link href="/login">로그인</Link>
            <Link href="/signup">회원가입</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* 페이지 제목 */}
        <div className="mb-6">
          <Link href="/" className="fitza-back mb-3">
            ← 홈으로
          </Link>

          <h1 className="mt-2 text-3xl font-bold">메뉴 목록 · 검색</h1>

          <p className="mt-3 text-sm text-gray-600">
            검색어: "{search}" · 결과 {filteredProducts.length}개
          </p>
        </div>

        {/* 검색 필터에 메인 화면과 동일한 공통 카드 및 입력창 스타일 적용. */}
        <section className="fitza-card mb-6 p-4">
          <form
            onSubmit={handleSearch}
            className="flex flex-wrap items-end gap-3"
          >
            <label className="flex flex-col gap-2 text-sm">
              <span className="font-semibold">검색</span>

              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="메뉴 이름"
                className="fitza-control h-11 w-52 px-3"
              />
            </label>

            <label className="flex flex-col gap-2 text-sm">
              <span className="font-semibold">브랜드</span>

              <select
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  setPage(1);
                }}
                className="fitza-control h-11 px-3"
              >
                <option value="전체">전체</option>

                {brands.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-2 text-sm">
              <span className="font-semibold">카테고리</span>

              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="fitza-control h-11 px-3"
              >
                <option value="전체">전체</option>

                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            {/* 영양 배지 필터 */}
            <div className="flex flex-col gap-2 text-sm">
              <span className="font-semibold">배지</span>

              <div className="flex h-11 flex-wrap items-center gap-3">
                <label className="flex items-center gap-1">
                  <input type="checkbox" disabled />
                  저칼로리
                </label>

                <label className="flex items-center gap-1">
                  <input type="checkbox" disabled />
                  저나트륨
                </label>

                <label className="flex items-center gap-1">
                  <input type="checkbox" disabled />
                  고단백
                </label>
              </div>
            </div>

            <label className="flex flex-col gap-2 text-sm">
              <span className="font-semibold">정렬</span>

              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="fitza-control h-11 px-3"
              >
                <option value="popular">인기순</option>
                <option value="high">가격 높은순</option>
                <option value="low">가격 낮은순</option>
              </select>
            </label>

            <button
              type="submit"
              className="fitza-button fitza-primary h-11 px-6 text-sm"
            >
              검색
            </button>
          </form>
        </section>

        {/* 상품 목록 */}
        <section>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((pizza) => {
              const variant = getVariant(pizza);
              const nutrition = getNutrition(pizza);
              const isSelected = selectedIds.includes(pizza.id);

              return (
                <article key={pizza.id} className="fitza-card p-4">
                  {/* 상품 이미지 클릭 시 상세 페이지 이동 */}
                  <Link
                    href={`/menu/${pizza.id}`}
                    className="fitza-image mb-3 flex aspect-square items-center justify-center overflow-hidden text-sm text-gray-500"
                    aria-label={`${pizza.name} 상세 페이지`}
                  >
                    {pizza.image_url?.trim() ? (
                      <Image
                        src={pizza.image_url}
                        alt={pizza.name}
                        width={400}
                        height={400}
                        className="h-full w-full object-contain transition-transform hover:scale-105"
                      />
                    ) : (
                      <span>이미지 준비 중</span>
                    )}
                  </Link>

                  <div className="mb-2 flex flex-wrap gap-2 text-xs">
                    <span className="fitza-tag px-2 py-1">영양 정보</span>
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

                  {/* 상품 이름 클릭 시 상세 페이지 이동 */}
                  <Link
                    href={`/menu/${pizza.id}`}
                    className="font-bold hover:underline"
                  >
                    {pizza.name}
                  </Link>

                  <p className="mt-2 text-sm text-gray-600">
                    {pizza.brand} ·{" "}
                    {variant?.price.toLocaleString("ko-KR") ?? "-"}원
                  </p>

                  <p className="mt-2 text-sm text-gray-600">
                    1조각 기준 {nutrition.kcal.toLocaleString("ko-KR")}kcal ·
                    나트륨 {nutrition.sodium.toLocaleString("ko-KR")}mg
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(pizza.id)}
                      className={`fitza-button py-3 text-sm ${
                        isSelected ? "fitza-active" : ""
                      }`}
                    >
                      {isSelected ? "비교 취소" : "비교 담기"}
                    </button>

                    {/* 상세 보기 버튼도 실제 상세 페이지로 이동 */}
                    <Link
                      href={`/menu/${pizza.id}`}
                      className="fitza-button fitza-primary py-3 text-sm"
                    >
                      상세 보기
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {visibleProducts.length === 0 && (
            <div className="fitza-empty p-12 text-center text-gray-500">
              검색 결과가 없습니다.
            </div>
          )}
        </section>

        {/* 현재 페이지는 fitza-active로 강조. */}
        {totalPages > 1 && (
          <div className="my-8 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1}
              className="fitza-button px-5 py-3 disabled:opacity-30"
            >
              이전
            </button>

            {pageNumbers.map((number) => (
              <button
                type="button"
                key={number}
                onClick={() => setPage(number)}
                className={`fitza-button px-5 py-3 ${
                  page === number ? "fitza-active" : ""
                }`}
              >
                {number}
              </button>
            ))}

            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              disabled={page === totalPages}
              className="fitza-button px-5 py-3 disabled:opacity-30"
            >
              다음
            </button>
          </div>
        )}

        {/* 비교 목록 */}
        <section
          id="comparison"
          className="fitza-card my-8 flex flex-wrap items-center justify-between gap-4 p-4"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold">
              비교함 {selectedIds.length}/3
            </span>

            {selectedProducts.map((pizza) => (
              <button
                type="button"
                key={pizza.id}
                onClick={() => toggleCompare(pizza.id)}
                className="fitza-button px-3 py-2 text-xs"
              >
                {pizza.name} [x]
              </button>
            ))}

            {selectedIds.length === 0 && (
              <span className="text-sm text-gray-500">
                비교할 메뉴를 담아주세요.
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowComparison(true)}
            disabled={selectedIds.length < 2}
            className="fitza-button fitza-primary px-6 py-3 text-sm disabled:opacity-30"
          >
            비교하기
          </button>
        </section>

        {/* 비교 결과 */}
        {showComparison && (
          <section className="fitza-card my-8 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">선택한 메뉴 비교</h2>

              <button
                type="button"
                onClick={() => setShowComparison(false)}
                className="fitza-button px-3 py-2 text-sm"
              >
                닫기
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {selectedProducts.map((pizza) => {
                const variant = getVariant(pizza);
                const nutrition = getNutrition(pizza);

                return (
                  <div key={pizza.id} className="fitza-card p-4">
                    <Link
                      href={`/menu/${pizza.id}`}
                      className="font-bold hover:underline"
                    >
                      {pizza.name}
                    </Link>

                    <p className="mt-2 text-sm">{pizza.brand}</p>

                    <p className="mt-2 text-sm">
                      가격: {variant?.price.toLocaleString("ko-KR")}원
                    </p>

                    <p className="mt-2 text-sm">열량: {nutrition.kcal}kcal</p>

                    <p className="mt-2 text-sm">나트륨: {nutrition.sodium}mg</p>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* 푸터 */}
      <footer className="fitza-footer mt-8">
        <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-gray-600">
          <p className="font-bold text-black">FITZA</p>
          <p className="mt-3">팀 도우너즈 · 영양성분 출처 · 문의</p>
        </div>
      </footer>
    </div>
  );
}
