import Link from "next/link";
import styles from "../admin.module.css";

export default function AdminDeniedPage() {
  return (
    <main className={styles.deniedPage}>
      <div className={styles.deniedCard}>
        <span className={styles.deniedBadge}>접근 제한</span>
        <h1>관리자 전용 페이지입니다.</h1>
        <p>관리자 권한이 없는 계정은 접근할 수 없습니다.</p>
        <Link href="/" className={styles.deniedBack}>
          홈으로 돌아가기
        </Link>
      </div>
    </main>
  );
}
