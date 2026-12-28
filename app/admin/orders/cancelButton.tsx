"use client";

import { useActionState } from "react";
import { cancelOrder } from "@/app/admin/orders/actions";

export default function CancelButton({ order_id }: { order_id: string }) {
  const [state, formAction, pending] = useActionState(cancelOrder, "");

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm(`${order_id}번 주문을 취소할까요?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="order_id" value={order_id} />
      <button
        type="submit"
        disabled={pending}
        className="cursor-pointer font-bold text-[#c2361b] underline"
      >
        {pending ? "취소 중..." : "주문 취소"}
      </button>
      {state && <p className="text-sm text-[#c2361b]">{state}</p>}
    </form>
  );
}
