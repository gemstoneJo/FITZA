"use client";

import Link from "next/link";
import { useEffect } from "react";

type Props = {
  error: unknown;
  retry: () => void;
};

export default function ErrorPage({ error, retry }: Props) {
  // 개발자가 원인을 볼 수 있게 콘솔에 남김
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-bold">문제가 발생했어요</h1>
      <p className="text-gray-500">잠시 후 다시 시도해 주세요.</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded bg-orange-500 px-6 py-2 text-white"
        >
          다시 시도
        </button>
        <Link href="/" className="rounded border px-6 py-2">
          메인으로 가기
        </Link>
      </div>
    </main>
  );
}
