import { getAdminMenus, countMenus, PAGE_SIZE } from "@/lib/menus";
import styles from "@/app/admin/admin.module.css";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import Image from "next/image";
import BrandFilter from "@/app/admin/menus/brandFilter";
import DeleteButton from "@/app/admin/menus/deleteButton";

export const instant = false;

const number = new Intl.NumberFormat("ko-kr");

type Props = {
  searchParams: Promise<{ q?: string; page?: string; brand?: string }>;
};

export default async function AdminMenuspage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedMenusPage searchParams={searchParams} />
    </Suspense>
  );
}

async function ProtectedMenusPage({ searchParams }: Props) {
  // 관리자 권한 확인 후 상품 목록 조회.
  await requireAdmin();
  const { q = "", page = "1", brand = "" } = await searchParams;
  const currentPage = Math.max(1, Number(page) || 1);
  // 데이터 조회
  const menus = await getAdminMenus(q, currentPage, brand);
  const total = await countMenus(q, brand);
  const totalPages = Math.ceil(total / PAGE_SIZE);
  return (
    <main className={styles.dashboard}>
      <header>
        <h1>상품 관리</h1>
        <p>등록된 상품을 확인하고 관리해요.</p>
      </header>

      <section className={`${styles.card} ${styles.recentOrders}`}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>상품 목록</h2>
            <p>전체 {total}개 · 가격은 기본 옵션 기준이에요.</p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/admin/toppings"
              className="inline-flex min-h-11 items-center rounded-[14px] border border-[#c2361b] px-4 font-bold text-[#c2361b]"
            >
              토핑 관리
            </Link>
            <Link
              href="/admin/menus/new"
              className="inline-flex min-h-11 items-center rounded-[14px] bg-[#c2361b] px-4 font-bold text-white"
            >
              상품 등록
            </Link>
          </div>
        </div>

        <form className="my-4 flex gap-2">
          <input type="hidden" name="brand" value={brand} />
          <input
            name="q"
            defaultValue={q}
            placeholder="메뉴 검색"
            aria-label="메뉴 검색"
            className="min-h-11 flex-1 rounded-[14px] border px-4"
          />
          <button
            type="submit"
            className="min-h-11 rounded-[14px] bg-[#c2361b] px-4 font-bold text-white"
          >
            검색
          </button>
        </form>

        {/* 상품이 없을 때 안내 문구 */}
        {menus.length === 0 && (
          <p>{q ? "검색 결과가 없습니다." : "등록된 메뉴가 없습니다."}</p>
        )}

        <div className={styles.tableScroll}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th>메뉴아이디</th>
                <th>메뉴명</th>
                <th>
                  <BrandFilter q={q} brand={brand} />
                </th>
                <th>카테고리</th>
                <th>가격</th>
                <th>상태</th>
                <th>재고</th>
                <th>사진</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {menus.map((menu) => (
                <tr key={menu.menu_id}>
                  <td>{menu.menu_id}</td>
                  <td>{menu.name}</td>
                  <td>{menu.brand}</td>
                  <td>{menu.category}</td>
                  <td>{number.format(menu.price)}원</td>
                  <td>{menu.status}</td>
                  <td>{menu.stock ?? "Null"}</td>
                  <td>
                    {menu.image_url ? (
                      <Image
                        src={menu.image_url}
                        alt={menu.name}
                        width={56}
                        height={56}
                        className="h-14 w-14 object-contain"
                      />
                    ) : (
                      "사진 없음"
                    )}
                  </td>
                  <td>
                    <Link
                      href={`/admin/menus/${menu.menu_id}/edit`}
                      className="font-bold text-[#c2361b] underline"
                    >
                      수정
                    </Link>
                    <DeleteButton menu_id={menu.menu_id} name={menu.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <nav className="mt-4 flex items-center justify-center gap-4">
          {currentPage > 1 && (
            <Link
              href={{
                pathname: "/admin/menus",
                query: { q, brand, page: currentPage - 1 },
              }}
            >
              이전
            </Link>
          )}
          <span>
            {currentPage} / {totalPages}
          </span>
          {currentPage < totalPages && (
            <Link
              href={{
                pathname: "/admin/menus",
                query: { q, brand, page: currentPage + 1 },
              }}
            >
              다음
            </Link>
          )}
        </nav>
      </section>
    </main>
  );
}
