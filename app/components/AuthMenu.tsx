import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";

export default async function AuthMenu() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <>
        <Link href="/login">로그인</Link>
        <Link href="/signup">회원가입</Link>
      </>
    );
  }

  return (
    <>
      <span>{user.name}님</span>
      <Link href="/mypage">마이페이지</Link>
      <form action={logout}>
        <button type="submit">로그아웃</button>
      </form>
    </>
  );
}
