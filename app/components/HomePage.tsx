"use client";

import type { PizzaVariant } from "../types/pizza";
import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import pizzaData from "../../data/Pizza.json";

const ITEMS_PER_PAGE = 3;
const MAX_COMPARE = 3;
const COMPARE_STORAGE_KEY = "fitza-compare";

export default function HomePage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [brand, setBrand] = useState("전체 브랜드");
  const [category, setCategory] = useState("전체 메뉴");
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);

  // 비교담기 목록
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareLoaded, setCompareLoaded] = useState(false);

  const products = pizzaData.items;

  const categories = Array.from(
    new Set(products.map((pizza) => pizza.category)),
  );

  // 저장된 비교담기 목록 불러오기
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

  // 비교담기 목록 저장
  useEffect(() => {
    if (!compareLoaded) return;

    localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(compareIds));
  }, [compareIds, compareLoaded]);

  // 메인 화면의 메뉴 검색 실행
  function handleMenuSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  // 비교담기 추가 및 해제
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

  // 비교담기 전체 비우기
  function clearCompare() {
    setCompareIds([]);
  }

  // 비교 상품 목록
  const compareProducts = products.filter((pizza) =>
    compareIds.includes(pizza.id),
  );

  // 브랜드 및 카테고리 필터, 검색어 적용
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

  // 페이지네이션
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

  return (
    <div className="min-h-screen bg-white text-black">
      {/* 상단 헤더 */}
      <header className="border-b">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <a href="/" className="text-3xl font-bold">
            FITZA
          </a>

          <nav className="flex flex-wrap items-center gap-5 text-sm">
            <a href="/">메뉴</a>
            <a href="#brands">브랜드 비교</a>
          </nav>

          {/* 상단 검색 */}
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
            <a href="#cart">장바구니</a>
            <a href="#login">로그인</a>
            <a href="#signup">회원가입</a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* 페이지 제목 */}
        <div className="mb-6">
          <p className="text-sm text-gray-500">화면: 메인</p>
          <h1 className="mt-2 text-2xl font-bold">메인</h1>
        </div>

        {/* 메인 배너 */}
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
                className="h-12 w-64 border border-gray-300 px-3 text-sm"
              />

              <button
                type="submit"
                className="h-12 rounded-md bg-gray-900 px-6 text-sm text-white"
              >
                [검색]
              </button>
            </form>

            {/* 브랜드 선택 */}
            <div className="relative">
              <select
                value={brand}
                onChange={(e) => changeBrand(e.target.value)}
                className="h-12 w-32 appearance-none border border-gray-300 bg-white px-4 pr-10 text-sm"
              >
                <option>전체 브랜드</option>
                <option>피자헛</option>
                <option>도미노피자</option>
              </select>

              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs">
                ▼
              </span>
            </div>

            {/* 카테고리 선택 */}
            <div className="relative">
              <select
                value={category}
                onChange={(e) => changeCategory(e.target.value)}
                className="h-12 w-28 appearance-none border border-gray-300 bg-white px-4 pr-10 text-sm"
              >
                <option>전체 메뉴</option>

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

            {/* 정렬 버튼 */}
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

        {/* 인기 메뉴 및 검색 결과 */}
        <section id="popular" className="my-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-2xl font-bold">
              {search ? "검색 결과" : "인기 메뉴"}
            </h2>

            <p className="text-sm text-gray-500">
              판매 수량 기준 · 가격은 한 판, 열량은 한 조각 기준
            </p>
          </div>

          {/* 상품 카드 */}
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
                    상품 이미지 준비 중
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

                  {/* 비교담기 버튼 */}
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

          {/* 페이지 이동 */}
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

        {/* 비교담기 목록 */}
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

        {/* 신상품 */}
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
              <a
                href="https://www.pizzahut.co.kr/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                피자헛
              </a>

              <a
                href="https://web.dominos.co.kr/main"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                도미노피자
              </a>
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

      {/* 푸터 */}
      <footer className="border-t bg-gray-50">
        <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-gray-600">
          <p className="font-bold text-black">FITZA</p>
          <p className="mt-3">팀 도우너즈 · 영양성분 출처 · 문의</p>
        </div>
      </footer>
    </div>
  );
}
