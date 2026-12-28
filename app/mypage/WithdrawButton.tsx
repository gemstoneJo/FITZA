"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { withdraw } from "./actions";

export default function WithdrawButton() {
  const [open, setOpen] = useState(false); // 확인 모달이 열렸는지
  const [pending, setPending] = useState(false); // 탈퇴 처리 중인지
  const [message, setMessage] = useState(""); // 실패 안내 문구

  const handleWithdraw = async () => {
    setPending(true);
    setMessage("");

    try {
      const result = await withdraw();

      if (!result.ok) {
        setMessage(result.message);
        setPending(false);
        return;
      }

      // 계정이 지워졌으니 로그인 쿠키도 지우고, 메인을 새로 열기
      await createClient().auth.signOut();
      window.location.replace("/");
    } catch (error) {
      console.error("회원 탈퇴 실패:", error);
      setMessage("문제가 발생했어요. 새로고침한 뒤 확인해 주세요.");
      setPending(false);
    }
  };

  const closeModal = () => {
    setOpen(false);
    setMessage("");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-gray-500 underline"
      >
        회원 탈퇴
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="withdraw-title"
            className="w-full max-w-sm rounded-lg bg-white p-6 text-left"
          >
            <h2 id="withdraw-title" className="text-lg font-bold">
              정말 탈퇴하시겠어요?
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              회원정보와 장바구니가 삭제되고, 되돌릴 수 없어요.
            </p>
            {message && <p className="mt-2 text-sm text-red-600">{message}</p>}

            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={pending}
                className="flex-1 rounded border py-2 disabled:opacity-50"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleWithdraw}
                disabled={pending}
                className="flex-1 rounded bg-red-600 py-2 text-white disabled:opacity-50"
              >
                {pending ? "처리 중..." : "탈퇴하기"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
