"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type LoginState } from "./actions";
// import 추가
import { useSearchParams } from "next/navigation";

const initialState: LoginState = {};

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);
  const next = useSearchParams().get("next") ?? "/";

  return (
    <>
      <form action={formAction} noValidate className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          이메일
          <input
            name="email"
            type="email"
            defaultValue={state.email}
            className="rounded border px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1">
          비밀번호
          <input
            name="password"
            type="password"
            className="rounded border px-3 py-2"
          />
        </label>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        <input type="hidden" name="next" value={next} />
        <button
          type="submit"
          disabled={pending}
          className="mt-2 rounded bg-orange-500 py-2 text-white disabled:opacity-50"
        >
          {pending ? "로그인 중..." : "로그인"}
        </button>
      </form>
      <p className="mt-4 text-sm">
        처음이신가요?{" "}
        <Link href="/signup" className="underline">
          회원가입
        </Link>
      </p>
    </>
  );
}
