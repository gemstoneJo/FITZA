import { Suspense } from "react";
import Link from "next/link";
import { getMyProfile } from "@/lib/profile";
import WithdrawButton from "./WithdrawButton";

export default function MyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <Link href="/" className="fitza-back">
        ← 메인으로
      </Link>
      <h1 className="mb-6 mt-5 text-3xl font-bold">마이페이지</h1>

      <section className="fitza-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">회원정보</h2>
          <Link
            href="/mypage/edit"
            className="fitza-button px-4 py-2 text-sm"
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
        className="fitza-card fitza-card-link mt-4 flex items-center justify-between p-6 font-semibold transition"
      >
        <span>주문 내역</span>
        <span>→</span>
      </Link>
      <Link
        href="/mypage/password"
        className="fitza-card fitza-card-link mt-4 flex items-center justify-between p-6 font-semibold transition"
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
    <dl className="divide-y divide-[#e2ded5]">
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
      <dd className="min-w-0 break-words">{value || "등록된 정보가 없어요"}</dd>
    </div>
  );
}
