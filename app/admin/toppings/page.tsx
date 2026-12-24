import { Suspense } from "react";
import Link from "next/link";
import styles from "@/app/admin/admin.module.css";
import { requireAdmin } from "@/lib/auth";
import {
  countToppings,
  getAdminToppings,
  TOPPING_PAGE_SIZE,
} from "@/lib/topping";
import Image from "next/image";
import DeleteButton from "@/app/admin/toppings/deleteButton";
export const instant = false;

const number = new Intl.NumberFormat("ko-KR");

type Props = { searchParams: Promise<{ page?: string }> };

export default function AdminToppingPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedToppingsPage searchParams={searchParams} />
    </Suspense>
  );
}

async function ProtectedToppingsPage({ searchParams }: Props) {
  await requireAdmin();
  const { page = "1" } = await searchParams;
  const currentPage = Math.max(1, Number(page) || 1);
  const toppings = await getAdminToppings(currentPage);
  const total = await countToppings();
  const totalPages = Math.ceil(total / TOPPING_PAGE_SIZE);

  return (
    <main className={styles.dashboard}>
      <header>
        <h1>토핑 관리</h1>
      </header>

      <section className={`${styles.card}`}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>토핑 목록</h2>
            <p>전체 토핑 {number.format(total)}개</p>
          </div>
          <Link
            href="/admin/toppings/new"
            className="inline-flex min-h-11 items-center rounded-[14px] bg-[#c2361b] px-4 font-bold text-white"
          >
            토핑 등록
          </Link>
        </div>

        <div className={styles.tableScroll}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th>사진</th>
                <th>토핑 번호</th>
                <th>이름</th>
                <th>가격</th>
                <th>총 중량</th>
                <th>칼로리</th>
                <th>재고</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {toppings.map((topping) => (
                <tr key={topping.topping_id}>
                  <td>
                    {topping.image_url ? (
                      <Image
                        src={topping.image_url}
                        alt={topping.name}
                        width={56}
                        height={56}
                        className="h-14 w-14 object-contain"
                      />
                    ) : (
                      "사진 없음"
                    )}
                  </td>
                  <td>{topping.topping_id}</td>
                  <td>{topping.name}</td>
                  <td>{number.format(topping.price)}원</td>
                  <td>{topping.weight_g}g</td>
                  <td>{topping.kcal}kcal</td>
                  <td>{topping.stock ?? "Null"}</td>
                  <td>
                    <Link
                      href={`/admin/toppings/${topping.topping_id}/edit`}
                      className="font-bold text-[#c2361b] underline"
                    >
                      수정
                    </Link>
                    <DeleteButton
                      topping_id={topping.topping_id}
                      name={topping.name}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <nav className="mt-4 flex items-center justify-center gap-4">
          {currentPage > 1 && (
            <Link href={`/admin/toppings?page=${currentPage - 1}`}>이전</Link>
          )}
          <span>
            {currentPage} / {totalPages}
          </span>
          {currentPage < totalPages && (
            <Link href={`/admin/toppings?page=${currentPage + 1}`}>다음</Link>
          )}
        </nav>
      </section>
    </main>
  );
}
