"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { showToast } from "@/lib/toast";
import { changePassword, type PasswordState } from "./actions";

const initialState: PasswordState = {};
// 고객용 공통 입력창 스타일 재사용.
const inputClass = "fitza-control min-h-11 w-full px-3 py-2";
const errorClass = "text-sm text-red-600";

export default function PasswordForm() {
  const router = useRouter();

  const [state, formAction, pending] = useActionState(
    async (prev: PasswordState, formData: FormData) => {
      const result = await changePassword(prev, formData);
      if (result.ok) {
        showToast("비밀번호를 변경했어요.");
        router.push("/mypage");
      }
      return result;
    },
    initialState,
  );
  const e = state.errors;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        현재 비밀번호
        <input
          name="current"
          type="password"
          autoComplete="current-password"
          className={inputClass}
        />
      </label>
      {e?.current && <p className={errorClass}>{e.current}</p>}

      <label className="flex flex-col gap-1">
        새 비밀번호 (8자 이상)
        <input
          name="next"
          type="password"
          autoComplete="new-password"
          className={inputClass}
        />
      </label>
      {e?.next && <p className={errorClass}>{e.next}</p>}

      <label className="flex flex-col gap-1">
        새 비밀번호 확인
        <input
          name="confirm"
          type="password"
          autoComplete="new-password"
          className={inputClass}
        />
      </label>
      {e?.confirm && <p className={errorClass}>{e.confirm}</p>}

      {e?.form && <p className={errorClass}>{e.form}</p>}

      <div className="mt-2 flex gap-2">
        <Link href="/mypage" className="fitza-button flex-1 py-2 text-center">
          취소
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="fitza-button fitza-primary flex-1 py-2 disabled:opacity-50"
        >
          {pending ? "변경 중..." : "변경하기"}
        </button>
      </div>
    </form>
  );
}
