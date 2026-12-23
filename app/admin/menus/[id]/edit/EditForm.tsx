"use client";

import { useActionState } from "react";
import styles from "@/app/admin/admin.module.css";
import type { AdminMenuEdit } from "@/lib/types";

type Props = {
  menu: AdminMenuEdit;
  action: (prev: string, formData: FormData) => Promise<string>;
};

export default function EditForm({ menu, action }: Props) {
  const [state, formAction, pending] = useActionState(action, "");

  return (
    <form action={formAction}>
      <input type="hidden" name="menu_id" value={menu.menu_id} />
      <div className={styles.filters}>
        <label>
          메뉴명
          <input name="name" defaultValue={menu.name} required />
        </label>
        <label>
          설명
          <input name="description" defaultValue={menu.description ?? ""} />
        </label>
        <label>
          가격 (원)
          <input
            name="price"
            type="number"
            min="0"
            step="1"
            defaultValue={menu.price}
            required
          />
        </label>
        <label>
          상태
          <select
            name="status"
            defaultValue={menu.status}
            className="min-h-11 rounded-[14px] border border-[#e2ded5] bg-white px-3 py-2"
          >
            <option value="판매 중">판매 중</option>
            <option value="품절">품절</option>
            <option value="판매 중지">판매 중지</option>
          </select>
        </label>
        <label>
          재고
          <input
            name="stock"
            type="number"
            min="0"
            step="1"
            defaultValue={menu.stock ?? ""}
          />
        </label>
        <button type="submit" disabled={pending}>
          {pending ? "저장 중..." : "저장"}
        </button>
      </div>
      {state && <p className="mt-3 font-bold text-[#c2361b]">{state}</p>}
    </form>
  );
}
