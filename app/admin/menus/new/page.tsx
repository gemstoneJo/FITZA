import styles from "../../admin.module.css";
import { createMenu } from "../actions";
import MenuForm from "./MenuForm";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";

export default function NewMenuPage() {
  return (
    <Suspense fallback={<p>관리자 권한 확인 중...</p>}>
      <ProtectedNewMenuPage />
    </Suspense>
  );
}

async function ProtectedNewMenuPage() {
  // 관리자 권한 확인 후 상품 등록 화면 표시.
  await requireAdmin();
  return (
    <main className={styles.dashboard}>
      <h1>상품 등록</h1>
      <p>새 상품과 기본 옵션 1개를 등록해요. 옵션 추가는 상품 수정에서 해요.</p>

      <section className={`${styles.card} ${styles.recentOrders}`}>
        <MenuForm action={createMenu} />
      </section>
    </main>
  );
}
