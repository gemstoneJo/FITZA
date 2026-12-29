import Link from "next/link";
import type { ReactNode } from "react";

export default function MyPageLayout({ children }: { children: ReactNode }) {
  return (
    <div className="fitza-page">
      {/* 마이페이지 하위 화면에서 공통 헤더와 배경을 재사용. */}
      <header className="fitza-header">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-5">
          <Link href="/" className="fitza-brand text-3xl font-bold">
            FITZA
          </Link>
          <Link href="/mypage" className="text-sm font-semibold">
            마이페이지
          </Link>
        </div>
      </header>
      {children}
    </div>
  );
}
