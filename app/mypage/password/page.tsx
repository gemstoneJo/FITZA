import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import PasswordForm from "./PasswordForm";

export default function PasswordPage() {
  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="mb-6 text-2xl font-bold">비밀번호 변경</h1>
      <Suspense fallback={<p className="text-gray-500">불러오는 중...</p>}>
        <PasswordSection />
      </Suspense>
    </main>
  );
}

async function PasswordSection() {
  await requireUser("/mypage/password");
  // 들어올 때마다 빈 폼으로 새로 시작
  return <PasswordForm key={crypto.randomUUID()} />;
}
