import styles from "../../admin.module.css";
import { createMenu } from "../actions";
import MenuForm from "./MenuForm";

export default function NewMenuPage() {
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
