import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getAdminMenu } from "@/lib/menus";
import { notFound } from "next/navigation";
import styles from "@/app/admin/admin.module.css";
import { updateMenu } from "@/app/admin/menus/actions";
import EditForm from "./EditForm";
export const instant = false;

type Props = { params: Promise<{ id: string }> };

export default function EditMenuPage({ params }: Props) {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <EditMenu params={params} />
    </Suspense>
  );
}

async function EditMenu({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const menu = await getAdminMenu(id);
  if (!menu) notFound();
  return (
    <main className={styles.dashboard}>
      <h1>상품 수정</h1>
      <section className={`${styles.card} ${styles.recentOrders}`}>
        <EditForm menu={menu} action={updateMenu} />
      </section>
    </main>
  );
}
