import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import PasswordForm from "./PasswordForm";

export default function PasswordPage() {
  return (
    <main className="mx-auto w-full max-w-lg px-6 py-10">
      <Link href="/mypage" className="fitza-back">
        ← 마이페이지
      </Link>
      <h1 className="mb-6 mt-5 text-3xl font-bold">비밀번호 변경</h1>
      <section className="fitza-card p-6">
        <Suspense fallback={<p className="text-gray-500">불러오는 중...</p>}>
          <PasswordSection />
        </Suspense>
      </section>
    </main>
  );
}

async function PasswordSection() {
  await requireUser("/mypage/password");
  // 들어올 때마다 빈 폼으로 새로 시작
  return <PasswordForm key={crypto.randomUUID()} />;
}
