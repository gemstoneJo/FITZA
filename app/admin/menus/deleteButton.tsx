"use client";

import { useActionState } from "react";
import { deleteMenu } from "@/app/admin/menus/actions";

type Props = { menu_id: string; name: string };

export default function DeleteButton({ menu_id, name }: Props) {
  const [state, formAction, pending] = useActionState(deleteMenu, "");

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm(`${name} 상품을 삭제할까요?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="menu_id" value={menu_id} />
      <button
        type="submit"
        disabled={pending}
        className="cursor-pointer font-bold text-[#6b7280] underline"
      >
        삭제
      </button>
      {state && <p className="text-sm text-[#c2361b]">{state}</p>}
    </form>
  );
}
