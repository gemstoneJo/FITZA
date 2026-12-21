"use client";

import type { PizzaVariant } from "../types/pizza";
import { useEffect, useMemo, useState } from "react";
import pizzaData from "../../data/Pizza.json";

const ITEMS_PER_PAGE = 3;

type Pizza = (typeof pizzaData.items)[number];

export default function SearchResults({
  initialQuery,
}: {
  initialQuery: string;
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

  const COMPARE_STORAGE_KEY = "fitza-compare";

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

  const [detailPizza, setDetailPizza] = useState<Pizza | null>(null);
  const [showComparison, setShowComparison] = useState(false);

  const brands = Array.from(new Set(products.map((pizza) => pizza.brand)));

  const categories = Array.from(
    new Set(products.map((pizza) => pizza.category)),
  );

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

    const sliceCount = variant?.source_total_slices || 1;

    return {
      kcal: variant ? Math.round(variant.whole.kcal / sliceCount) : 0,
      sodium: variant ? Math.round(variant.whole.sodium_mg / sliceCount) : 0,
    };
  }

  return (
    <div className="min-h-screen bg-white text-black">
      {/* 헤더 */}
      <header className="border-b">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <a href="/" className="text-2xl font-bold">
            FITZA
          </a>

          <nav className="flex gap-5 text-sm">
            <a href="/">메뉴</a>
            <a href="/#brands">브랜드 비교</a>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <form
              action="/search"
              method="get"
              className="flex items-center gap-2"
            >
              <span className="text-sm">[검색]</span>
              <input
                type="text"
                name="q"
                placeholder="메뉴 이름 검색"
                className="border px-3 py-3 text-sm"
              />
            </form>

            <a href="#comparison" className="border px-4 py-3 text-sm">
              [장바구니]
            </a>

            <a href="#login" className="border px-4 py-3 text-sm">
              로그인
            </a>

            <a href="#signup" className="border px-4 py-3 text-sm">
              회원가입
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* 페이지 제목 */}
        <div className="mb-6">
          <p className="text-sm text-gray-500">화면: 메뉴 목록 · 검색</p>

          <h1 className="mt-2 text-3xl font-bold">메뉴 목록 · 검색</h1>

          <p className="mt-3 text-sm text-gray-600">
            검색어: "{search}" · 결과 {filteredProducts.length}개
          </p>
        </div>

        {/* 검색 및 필터 */}
        <section className="mb-6 rounded-lg border p-4">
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
                className="h-11 w-52 border px-3"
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
                className="h-11 border px-3"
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
                className="h-11 border px-3"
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
                className="h-11 border px-3"
              >
                <option value="popular">인기순</option>
                <option value="high">가격 높은순</option>
                <option value="low">가격 낮은순</option>
              </select>
            </label>

            <button
              type="submit"
              className="h-11 rounded-md bg-gray-900 px-6 text-sm text-white"
            >
              [검색]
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
                <article key={pizza.id} className="rounded-lg border p-3">
                  {/* 상품 이미지 */}
                  <div className="mb-2 flex aspect-square items-center justify-center border bg-gray-100 text-sm text-gray-500">
                    메뉴 사진
                  </div>

                  {/* 영양 배지 영역 */}
                  <div className="mb-3 flex gap-2 text-xs">
                    <span className="rounded-full border px-3 py-1">
                      영양 정보
                    </span>
                  </div>

                  <h2 className="font-bold">{pizza.name}</h2>

                  <p className="mt-2 text-sm text-gray-600">
                    {pizza.brand} ·{" "}
                    {variant?.price.toLocaleString("ko-KR") ?? "-"}원
                  </p>

                  <p className="mt-2 text-sm text-gray-600">
                    1조각 기준 {nutrition.kcal.toLocaleString("ko-KR")}kcal ·
                    나트륨 {nutrition.sodium.toLocaleString("ko-KR")}mg
                  </p>

                  {/* 상품 버튼 */}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => toggleCompare(pizza.id)}
                      className={`rounded-md border py-3 text-sm ${
                        isSelected ? "bg-gray-900 text-white" : "bg-white"
                      }`}
                    >
                      {isSelected ? "[비교 취소]" : "[비교 담기]"}
                    </button>

                    <button
                      onClick={() => setDetailPizza(pizza)}
                      className="rounded-md border py-3 text-sm"
                    >
                      [상세 보기]
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {visibleProducts.length === 0 && (
            <div className="border p-12 text-center text-gray-500">
              검색 결과가 없습니다.
            </div>
          )}
        </section>

        {/* 페이지 이동 */}
        {totalPages > 1 && (
          <div className="my-8 flex justify-center gap-2">
            <button
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1}
              className="rounded-md border px-5 py-3 disabled:opacity-30"
            >
              [이전]
            </button>

            {pageNumbers.map((number) => (
              <button
                key={number}
                onClick={() => setPage(number)}
                className={`rounded-md border px-5 py-3 ${
                  page === number ? "bg-gray-900 text-white" : ""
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
              className="rounded-md border px-5 py-3 disabled:opacity-30"
            >
              [다음]
            </button>
          </div>
        )}

        {/* 비교 목록 */}
        <section
          id="comparison"
          className="my-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold">
              비교함 {selectedIds.length}/3
            </span>

            {selectedProducts.map((pizza) => (
              <button
                key={pizza.id}
                onClick={() => toggleCompare(pizza.id)}
                className="rounded-full border px-3 py-2 text-xs"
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
            onClick={() => setShowComparison(true)}
            disabled={selectedIds.length < 2}
            className="rounded-md bg-gray-900 px-6 py-3 text-sm text-white disabled:opacity-30"
          >
            [비교하기]
          </button>
        </section>

        {/* 비교 결과 */}
        {showComparison && (
          <section className="my-8 border p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">선택한 메뉴 비교</h2>

              <button
                onClick={() => setShowComparison(false)}
                className="border px-3 py-2 text-sm"
              >
                닫기
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {selectedProducts.map((pizza) => {
                const variant = getVariant(pizza);
                const nutrition = getNutrition(pizza);

                return (
                  <div key={pizza.id} className="border p-4">
                    <h3 className="font-bold">{pizza.name}</h3>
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

      {/* 상세 보기 */}
      {detailPizza && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">{detailPizza.name}</h2>

              <button
                onClick={() => setDetailPizza(null)}
                className="border px-3 py-2"
              >
                닫기
              </button>
            </div>

            <p className="text-sm text-gray-600">브랜드: {detailPizza.brand}</p>

            <p className="mt-2 text-sm text-gray-600">
              가격: {getVariant(detailPizza)?.price.toLocaleString("ko-KR")}원
            </p>

            <p className="mt-2 text-sm text-gray-600">
              1조각 열량: {getNutrition(detailPizza).kcal}kcal
            </p>

            <p className="mt-2 text-sm text-gray-600">
              1조각 나트륨: {getNutrition(detailPizza).sodium}mg
            </p>
          </div>
        </div>
      )}

      {/* 푸터 */}
      <footer className="mt-8 border-t">
        <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-gray-600">
          바닥글: 팀 도우너즈 · 영양성분 출처 · 문의
        </div>
      </footer>
    </div>
  );
}
