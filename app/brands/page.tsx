import Link from "next/link";
import { getBrandNutrition } from "@/lib/brandNutrition";

const ROWS = [
  { label: "열량", key: "kcal" as const, unit: "kcal" },
  { label: "탄수화물", key: "carbs_g" as const, unit: "g" },
  { label: "단백질", key: "protein_g" as const, unit: "g" },
  { label: "지방", key: "fat_g" as const, unit: "g" },
  { label: "포화지방", key: "saturated_fat_g" as const, unit: "g" },
  { label: "당류", key: "sugar_g" as const, unit: "g" },
  { label: "나트륨", key: "sodium_mg" as const, unit: "mg" },
];
// 브랜드 → 막대 색
const BRAND_COLORS: Record<string, string> = {
  도미노피자: "bg-[#c2361b]",
  노모어피자: "bg-[#d69e56]",
  피자스쿨: "bg-[#648b81]",
};

export default function BrandsPage() {
  const brands = getBrandNutrition();

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-[#16181d]">
      <header className="border-b border-[#e2ded5] bg-white">
        <div className="mx-auto max-w-5xl px-6 py-5">
          <Link href="/" className="text-3xl font-bold">
            FITZA
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-6 py-10">
        <Link href="/" className="text-sm underline">
          홈으로
        </Link>
        <h1 className="mt-4 text-3xl font-bold">브랜드 영양 비교</h1>
        <p className="mt-2 text-[#5a5e66]">
          피자 100g당 평균이에요. 기본 옵션 기준이고 사이드와 음료는 빠져
          있어요.
        </p>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {ROWS.map((row) => {
            const max = Math.max(...brands.map((item) => item[row.key]));

            return (
              <section
                key={row.key}
                className={`rounded-[20px] border border-[#e2ded5] bg-white p-5 ${
                  row.key === "kcal" ? "md:col-span-2" : ""
                }`}
              >
                <h2 className="text-lg font-bold">{row.label}</h2>

                {brands.map((item) => (
                  <div key={item.brand} className="mt-4">
                    <div className="flex justify-between text-sm">
                      <span>
                        {item.brand} ({item.count}종)
                      </span>
                      <span className="font-bold">
                        {item[row.key].toFixed(1)}
                        {row.unit}
                      </span>
                    </div>
                    <div className="mt-1 h-3 rounded-full bg-[#ece8df]">
                      <div
                        className={`h-3 rounded-full ${BRAND_COLORS[item.brand]}`}
                        style={{ width: `${(item[row.key] / max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
