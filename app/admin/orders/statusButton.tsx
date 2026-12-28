"use client";

import { useActionState } from "react";
import { moveOrderStatus } from "@/app/admin/orders/actions";
import { nextStatus, statusLabels } from "@/lib/orderStatus";

type Props = { order_id: string; status: string };

export default function StatusButton({ order_id, status }: Props) {
  const [state, formAction, pending] = useActionState(moveOrderStatus, "");
  const next = nextStatus[status];
  if (!next) return null;

  return (
    <form action={formAction}>
      <input type="hidden" name="order_id" value={order_id} />
      <input type="hidden" name="status" value={status} />
      <button
        type="submit"
        disabled={pending}
        className="cursor-pointer font-bold underline"
      >
        {pending ? "변경 중..." : `${statusLabels[next]} 처리`}
      </button>
      {state && <p className="text-sm text-[#c2361b]">{state}</p>}
    </form>
  );
}
