import { Suspense } from "react";
import styles from "@/app/admin/admin.module.css";
import { requireAdmin } from "@/lib/auth";
import { getBadgeRules } from "@/lib/badges";
import { updateBadgeRules } from "@/app/admin/badges/actions";
import BadgeForm from "@/app/admin/badges/badgeForm";

export const instant = false;

export default function AdminBadgesPage() {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedBadgesPage />
    </Suspense>
  );
}

async function ProtectedBadgesPage() {
  await requireAdmin();
  const rules = await getBadgeRules();

  return (
    <main className={styles.dashboard}>
      <header>
        <h1>배지 기준</h1>
        <p>기준에 맞는 피자에 배지가 붙어요.</p>
      </header>

      <section className={`${styles.card} ${styles.recentOrders}`}>
        <BadgeForm rules={rules} action={updateBadgeRules} />
      </section>
    </main>
  );
}
