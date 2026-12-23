import Link from "next/link";
import styles from "../admin.module.css";

export default function AdminLoginPage() {
  return (
    <main className={styles.deniedPage}>
      <div className={styles.deniedCard}>
        <span className={styles.deniedBadge}>로그인 필요</span>
        <h1>관리자 로그인이 필요합니다.</h1>
        <p>관리자 페이지를 이용하려면 로그인해 주세요.</p>
        <Link href="/login?next=/admin" className={styles.deniedBack}>
          로그인하기
        </Link>
      </div>
    </main>
  );
}
