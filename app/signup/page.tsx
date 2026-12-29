"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signup, type SignupState } from "./actions";

const initialState: SignupState = {};
const inputClass = "w-full rounded border px-3 py-2";
const errorClass = "text-sm text-red-600";

export default function SignupPage() {
  const [state, formAction, pending] = useActionState(signup, initialState);
  const e = state.errors;
  const v = state.values;

  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="mb-6 text-2xl font-bold">회원가입</h1>

      <form action={formAction} noValidate className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          이름
          <input name="name" defaultValue={v?.name} className={inputClass} />
        </label>
        {e?.name && <p className={errorClass}>{e.name}</p>}

        <label className="flex flex-col gap-1">
          이메일
          <input
            name="email"
            type="email"
            defaultValue={v?.email}
            className={inputClass}
          />
        </label>
        {e?.email && <p className={errorClass}>{e.email}</p>}

        <label className="flex flex-col gap-1">
          연락처
          <input
            name="phone"
            type="tel"
            placeholder="010-1234-5678"
            defaultValue={v?.phone}
            className={inputClass}
          />
        </label>
        {e?.phone && <p className={errorClass}>{e.phone}</p>}

        <label className="flex flex-col gap-1">
          주소
          <input
            name="address"
            defaultValue={v?.address}
            className={inputClass}
          />
        </label>
        {e?.address && <p className={errorClass}>{e.address}</p>}

        <label className="flex flex-col gap-1">
          비밀번호 (8자 이상)
          <input name="password" type="password" className={inputClass} />
        </label>
        {e?.password && <p className={errorClass}>{e.password}</p>}

        <label className="flex flex-col gap-1">
          비밀번호 확인
          <input
            name="passwordConfirm"
            type="password"
            className={inputClass}
          />
        </label>
        {e?.passwordConfirm && (
          <p className={errorClass}>{e.passwordConfirm}</p>
        )}

        {e?.form && <p className={errorClass}>{e.form}</p>}

        <button
          type="submit"
          disabled={pending}
          className="mt-2 rounded bg-orange-500 py-2 text-white disabled:opacity-50"
        >
          {pending ? "가입 중..." : "가입하기"}
        </button>
      </form>

      <p className="mt-4 text-sm">
        이미 계정이 있나요?{" "}
        <Link href="/login" className="underline">
          로그인
        </Link>
      </p>

      <Link
        href="/"
        className="mt-4 flex w-full justify-center rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-100 transition"
      >
        홈으로
      </Link>
    </main>
  );
}
