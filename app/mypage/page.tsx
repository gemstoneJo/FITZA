import { Suspense } from "react";
import Link from "next/link";
import { getMyProfile } from "@/lib/profile";
import WithdrawButton from "./WithdrawButton";

export default function MyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl p-6">
      <Link href="/" className="text-sm text-gray-500 hover:underline">
        ← 메인으로
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-bold">마이페이지</h1>

      <section className="rounded-lg border p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">회원정보</h2>
          <Link
            href="/mypage/edit"
            className="rounded border px-3 py-1 text-sm hover:bg-gray-100"
          >
            수정
          </Link>
        </div>
        <Suspense fallback={<p className="text-gray-500">불러오는 중...</p>}>
          <MyInfo />
        </Suspense>
      </section>
      <Link
        href="/mypage/orders"
        className="mt-4 flex justify-between rounded-lg border p-6 font-semibold hover:bg-gray-50"
      >
        <span>주문 내역</span>
        <span>→</span>
      </Link>
      <Link
        href="/mypage/password"
        className="mt-4 flex justify-between rounded-lg border p-6 font-semibold hover:bg-gray-50"
      >
        <span>비밀번호 변경</span>
        <span>→</span>
      </Link>
      <div className="mt-6 text-right">
        <WithdrawButton />
      </div>
    </main>
  );
}

async function MyInfo() {
  const profile = await getMyProfile("/mypage");

  const joinedDate = profile.createdDate
    ? profile.createdDate.toLocaleDateString("ko-KR", {
        timeZone: "Asia/Seoul",
      })
    : null;

  return (
    <dl className="divide-y">
      <InfoRow label="이름" value={profile.name} />
      <InfoRow label="이메일" value={profile.email} />
      <InfoRow label="연락처" value={profile.phone} />
      <InfoRow label="주소" value={profile.address} />
      <InfoRow label="가입일" value={joinedDate} />
    </dl>
  );
}

function InfoRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex gap-4 py-3">
      <dt className="w-20 shrink-0 text-gray-500">{label}</dt>
      <dd>{value || "등록된 정보가 없어요"}</dd>
    </div>
  );
}
