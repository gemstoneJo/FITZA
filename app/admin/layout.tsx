"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import styles from "./admin.module.css";
import { adminLogout } from "./actions";

const menus = [
  { label: "대시보드", href: "/admin" },
  { label: "주문 관리", href: "/admin/orders" },
  { label: "상품 관리", href: "/admin/menus" },
  { label: "배지 기준", href: "/admin/badges" },
  { label: "회원 관리", href: "/admin/members" },
  { label: "통계", href: "/admin/statistics" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  // 로그인 및 권한 거부 화면에는 관리자 운영 메뉴 미표시
  if (pathname === "/admin/login" || pathname === "/admin/denied") {
    return children;
  }

  // 현재 주소 하나로 상단 경로와 왼쪽 메뉴 강조
  const currentMenu = menus.find((menu) => {
    // 토핑 관리 페이지는 상품 관리에 포함.
    if (menu.href === "/admin/menus") {
      if (
        pathname === "/admin/toppings" ||
        pathname.startsWith("/admin/toppings/")
      ) {
        return true;
      }
    }

    return menu.href === "/admin"
      ? pathname === menu.href
      : pathname === menu.href || pathname.startsWith(`${menu.href}/`);
  });
  return (
    <div className={styles.adminShell}>
      <header className={styles.adminTopbar}>
        <Link href="/admin" className={styles.adminBrand}>
          FITZA
        </Link>
        <span className={styles.adminBadge}>관리자</span>
        <span className={styles.adminTrail}>
          운영 메뉴{currentMenu ? ` / ${currentMenu.label}` : ""}
        </span>

        {/* 로그아웃 클릭 시 서버에서 로그인 세션 종료. */}
        <form action={adminLogout}>
          <button type="submit" className={styles.adminLogout}>
            로그아웃
          </button>
        </form>
      </header>

      <div className={styles.adminBody}>
        <aside className={styles.adminSidebar}>
          <h2>운영 메뉴</h2>
          <nav aria-label="관리자 운영 메뉴">
            <ul className={styles.adminMenu}>
              {menus.map(({ label, href }) => (
                <li key={label}>
                  {href ? (
                    <Link
                      href={href}
                      aria-current={
                        currentMenu?.href === href ? "page" : undefined
                      }
                    >
                      {label}
                    </Link>
                  ) : (
                    <span aria-disabled="true">{label}</span>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        {/* 상단·왼쪽 메뉴는 공유하고, 주소에 맞는 기존 페이지가 이 자리에 들어옴 */}
        <div className={styles.adminContent}>{children}</div>
      </div>
    </div>
  );
}
