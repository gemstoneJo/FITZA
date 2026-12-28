import { Suspense } from "react";
import { getMyProfile } from "@/lib/profile";
import EditForm from "./EditForm";

export default function EditPage() {
  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="mb-6 text-2xl font-bold">회원정보 수정</h1>
      <Suspense fallback={<p className="text-gray-500">불러오는 중...</p>}>
        <EditSection />
      </Suspense>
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
