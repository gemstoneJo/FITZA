import { Suspense } from "react";
import styles from "@/app/admin/admin.module.css";
import { requireAdmin } from "@/lib/auth";
import { createTopping } from "@/app/admin/toppings/actions";
import ToppingForm from "@/app/admin/toppings/toppingForm";

export const instant = false;

export default function NewToppingPage() {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <NewTopping />
    </Suspense>
  );
}

async function NewTopping() {
  await requireAdmin();
  return (
    <main className={styles.dashboard}>
      <h1>토핑 등록</h1>
      <section className={`${styles.card} ${styles.recentOrders}`}>
        <ToppingForm action={createTopping} />
      </section>
    </main>
  );
}
