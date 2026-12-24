"use client";

import { useActionState } from "react";
import styles from "@/app/admin/admin.module.css";
import type { AdminTopping } from "@/lib/types";

type Props = {
  topping?: AdminTopping; // 수정할 때만 받음
  action: (prev: string, formData: FormData) => Promise<string>;
};

export default function ToppingForm({ topping, action }: Props) {
  const [state, formAction, pending] = useActionState(action, "");

  const numbers = [
    { name: "price", label: "가격 (원)", step: "1", value: topping?.price },
    {
      name: "weight_g",
      label: "중량 (g)",
      step: "1",
      value: topping?.weight_g,
    },
    { name: "kcal", label: "열량 (kcal)", step: "0.1", value: topping?.kcal },
    {
      name: "protein_g",
      label: "단백질 (g)",
      step: "0.1",
      value: topping?.protein_g,
    },
    {
      name: "saturated_fat_g",
      label: "포화지방 (g)",
      step: "0.1",
      value: topping?.saturated_fat_g,
    },
    {
      name: "sodium_mg",
      label: "나트륨 (mg)",
      step: "0.1",
      value: topping?.sodium_mg,
    },
    {
      name: "sugar_g",
      label: "당류 (g)",
      step: "0.1",
      value: topping?.sugar_g,
    },
    {
      name: "carbs_g",
      label: "탄수화물 (g)",
      step: "0.1",
      value: topping?.carbs_g,
    },
    { name: "fat_g", label: "지방 (g)", step: "0.1", value: topping?.fat_g },
  ];

  return (
    <form action={formAction}>
      <div className={styles.filters}>
        <label>
          토핑 ID
          <input
            name="topping_id"
            defaultValue={topping?.topping_id}
            readOnly={topping !== undefined}
            placeholder="topping-common-corn"
            required
          />
        </label>
        <label>
          토핑명
          <input name="name" defaultValue={topping?.name} required />
        </label>
        <label>
          사진 주소
          <input
            name="image_url"
            defaultValue={topping?.image_url ?? ""}
            placeholder="/images/toppings/..."
          />
        </label>
        <label>
          재고
          <input
            name="stock"
            type="number"
            min="0"
            step="1"
            defaultValue={topping?.stock ?? ""}
          />
        </label>
        {numbers.map((item) => (
          <label key={item.name}>
            {item.label}
            <input
              name={item.name}
              type="number"
              min="0"
              step={item.step}
              defaultValue={item.value}
              required
            />
          </label>
        ))}
        <button type="submit" disabled={pending}>
          {pending ? "저장 중..." : "저장"}
        </button>
      </div>
      {state && <p className="mt-3 font-bold text-[#c2361b]">{state}</p>}
    </form>
  );
}
