import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-5xl font-bold text-orange-500">404</p>
      <h1 className="text-xl font-bold">페이지를 찾을 수 없어요</h1>
      <p className="text-gray-500">주소가 잘못되었거나 사라진 페이지에요.</p>
      <Link href="/" className="rounded bg-orange-500 px-6 py-2 text-white">
        메인으로 가기
      </Link>
    </main>
  );
}
