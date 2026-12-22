import { Suspense } from "react";
import { requireUser } from "@/lib/auth";

export default function MyPage() {
  return (
    <main className="p-6">
      <h1 className="mb-4 text-2xl font-bold">마이페이지</h1>
      <Suspense fallback={<p>불러오는 중...</p>}>
        <MyInfo />
      </Suspense>
    </main>
  );
}

async function MyInfo() {
  const user = await requireUser("/mypage");
  return (
    <p>
      {user.name}님 ({user.email}) 환영해요!
    </p>
  );
}
