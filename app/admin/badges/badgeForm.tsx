"use client";

import { useActionState } from "react";
import styles from "@/app/admin/admin.module.css";
import type { BadgeRule } from "@/lib/types";

type Props = {
  rules: BadgeRule[];
  action: (prev: string, formData: FormData) => Promise<string>;
};

export default function BadgeForm({ rules, action }: Props) {
  const [state, formAction, pending] = useActionState(action, "");

  return (
    <form action={formAction}>
      <div className={styles.filters}>
        {rules.map((rule) => (
          <label key={rule.badge}>
            {rule.label} (1조각 {rule.nutrient === "kcal" ? "kcal" : "g"}{" "}
            {rule.comparison === "<=" ? "이하" : "이상"})
            <input
              name={rule.badge}
              type="number"
              min="0"
              step="0.1"
              defaultValue={rule.threshold}
              required
            />
          </label>
        ))}
        <button type="submit" disabled={pending}>
          {pending ? "저장 중..." : "저장"}
        </button>
      </div>
      {state && <p className="mt-3 font-bold">{state}</p>}
    </form>
  );
}
