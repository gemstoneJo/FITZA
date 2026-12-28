"use client";

import { useRouter } from "next/navigation";

type Props = { q: string; brand: string };

export default function BrandFilter({ q, brand }: Props) {
  const router = useRouter();

  return (
    <select
      key={brand}
      defaultValue={brand}
      aria-label="브랜드 선택"
      className="bg-transparent font-bold"
      onChange={(e) => {
        const params = new URLSearchParams({ q, brand: e.target.value });
        router.push(`/admin/menus?${params}`);
      }}
    >
      <option value="">브랜드명</option>
      <option value="도미노피자">도미노피자</option>
      <option value="노모어피자">노모어피자</option>
      <option value="피자스쿨">피자스쿨</option>
    </select>
  );
}
