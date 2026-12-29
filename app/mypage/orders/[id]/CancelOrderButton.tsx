"use client";

import { useState } from "react";
import { showToast } from "@/lib/toast";
import { cancelMyOrder } from "./actions";

export default function CancelOrderButton({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false); // 확인 모달이 열렸는지
  const [pending, setPending] = useState(false); // 취소 처리 중인지

  const handleCancel = async () => {
    setPending(true);

    try {
      const result = await cancelMyOrder(orderId);
      showToast(result.ok ? "주문을 취소했어요." : result.message);
    } catch (error) {
      console.error("주문 취소 실패:", error);
      showToast("문제가 발생했어요. 새로고침한 뒤 확인해 주세요.");
    }

    setPending(false);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded border border-red-600 py-2 text-red-600 hover:bg-red-50"
      >
        주문 취소
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-title"
            className="w-full max-w-sm rounded-lg bg-white p-6"
          >
            <h2 id="cancel-title" className="text-lg font-bold">
              주문을 취소하시겠어요?
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              취소한 주문은 되돌릴 수 없어요.
            </p>

            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={pending}
                className="flex-1 rounded border py-2 disabled:opacity-50"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={pending}
                className="flex-1 rounded bg-red-600 py-2 text-white disabled:opacity-50"
              >
                {pending ? "처리 중..." : "취소하기"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
