import { Suspense } from "react";
import Link from "next/link";
import { getMyProfile } from "@/lib/profile";
import EditForm from "./EditForm";

export default function EditPage() {
  return (
    <main className="mx-auto w-full max-w-lg px-6 py-10">
      <Link href="/mypage" className="fitza-back">
        ← 마이페이지
      </Link>
      <h1 className="mb-6 mt-5 text-3xl font-bold">회원정보 수정</h1>
      <section className="fitza-card p-6">
        <Suspense fallback={<p className="text-gray-500">불러오는 중...</p>}>
          <EditSection />
        </Suspense>
      </section>
    </main>
  );
}

async function EditSection() {
  const profile = await getMyProfile("/mypage/edit");

  return (
    <EditForm
      key={crypto.randomUUID()}
      email={profile.email}
      name={profile.name}
      phone={profile.phone ?? ""}
      address={profile.address ?? ""}
    />
  );
}
