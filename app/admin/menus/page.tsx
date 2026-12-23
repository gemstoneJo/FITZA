import { getAdminMenus } from "@/lib/menus";
import styles from "@/app/admin/admin.module.css";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import Image from "next/image";

export const instant = false;

const number = new Intl.NumberFormat("ko-kr");

export default async function AdminMenuspage() {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedMenusPage />
    </Suspense>
  );
}

async function ProtectedMenusPage() {
  // 관리자 권한 확인 후 상품 목록 조회.
  await requireAdmin();
  // 데이터 조회
  const menus = await getAdminMenus();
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
            <p>전체 {menus.length}개 · 가격은 기본 옵션 기준이에요.</p>
          </div>
          <Link
            href="/admin/menus/new"
            className="inline-flex min-h-11 items-center rounded-[14px] bg-[#c2361b] px-4 font-bold text-white"
          >
            상품 등록
          </Link>
        </div>

        {/* 상품이 없을 때 안내 문구 */}
        {menus.length === 0 && <p>등록된 상품이 없습니다.</p>}

        <div className={styles.tableScroll}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th>메뉴아이디</th>
                <th>메뉴명</th>
                <th>브랜드명</th>
                <th>카테고리</th>
                <th>가격</th>
                <th>상태</th>
                <th>재고</th>
                <th>사진</th>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
