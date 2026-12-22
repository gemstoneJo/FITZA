"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, demoLogin, type LoginState } from "./actions";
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
      <div className="mt-6 flex flex-col gap-2 border-t pt-4">
        <p className="text-sm text-gray-500">시연용 계정으로 바로 둘러보기</p>
        <form action={demoLogin}>
          <input type="hidden" name="type" value="user" />
          <input type="hidden" name="next" value={next} />
          <button type="submit" className="w-full rounded border py-2">
            일반 회원으로 로그인
          </button>
        </form>
        <form action={demoLogin}>
          <input type="hidden" name="type" value="demo" />
          <input type="hidden" name="next" value={next} />
          <button type="submit" className="w-full rounded border py-2">
            인바디 샘플 회원으로 로그인
          </button>
        </form>
      </div>
      <p className="mt-4 text-sm">
        처음이신가요?{" "}
        <Link href="/signup" className="underline">
          회원가입
        </Link>
      </p>
    </>
  );
}
