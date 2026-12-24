"use client";

import { useActionState } from "react";
import { deleteTopping } from "@/app/admin/toppings/actions";

type Props = { topping_id: string; name: string };

export default function DeleteButton({ topping_id, name }: Props) {
  const [state, formAction, pending] = useActionState(deleteTopping, "");

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm(`${name} 토핑을 삭제할까요?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="topping_id" value={topping_id} />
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
