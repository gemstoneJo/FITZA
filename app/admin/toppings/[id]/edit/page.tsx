import { Suspense } from "react";
import { notFound } from "next/navigation";
import styles from "@/app/admin/admin.module.css";
import { requireAdmin } from "@/lib/auth";
import { getAdminTopping } from "@/lib/topping";
import { updateTopping } from "@/app/admin/toppings/actions";
import ToppingForm from "@/app/admin/toppings/toppingForm";

export const instant = false;

type Props = { params: Promise<{ id: string }> };

export default function EditToppingPage({ params }: Props) {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <EditTopping params={params} />
    </Suspense>
  );
}

async function EditTopping({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const topping = await getAdminTopping(id);
  if (!topping) notFound();
  return (
    <main className={styles.dashboard}>
      <h1>토핑 수정</h1>
      <section className={`${styles.card} ${styles.recentOrders}`}>
        <ToppingForm topping={topping} action={updateTopping} />
      </section>
    </main>
  );
}
