import { Suspense } from "react";
import Link from "next/link";
import LoginForm from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="mb-6 text-2xl font-bold">로그인</h1>

      {/* 도전 기능에서 주소의 ?next= 를 읽을 때 Suspense가 필요해서 미리 감싸둠 */}
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>

      <Link
        href="/"
        className="mt-4 flex w-full justify-center rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-100 transition"
      >
        홈으로
      </Link>
    </main>
  );
}
