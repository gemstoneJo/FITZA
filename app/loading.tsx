export default function Loading() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-3">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
      <p className="text-gray-500">불러오는 중이에요...</p>
    </main>
  );
}
