"use client";

import Link from "next/link";
import { useActionState } from "react";
import { updateProfile, type EditState } from "./actions";

const initialState: EditState = {};
// 고객용 공통 입력창 스타일 재사용.
const inputClass = "fitza-control min-h-11 w-full px-3 py-2";
const errorClass = "text-sm text-red-600";

type Props = {
  email: string;
  name: string;
  phone: string;
  address: string;
};

export default function EditForm({ email, name, phone, address }: Props) {
  const [state, formAction, pending] = useActionState(
    updateProfile,
    initialState,
  );
  const e = state.errors;
  // 에러가 나면 방금 입력한 값, 처음에는 DB에 저장된 값을 보여줌
  const v = state.values ?? { name, phone, address };

  return (
    <form action={formAction} noValidate className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        이메일 (변경 불가)
        <p className="fitza-empty min-h-11 break-all px-3 py-2 text-gray-500">{email}</p>
      </div>

      <label className="flex flex-col gap-1">
        이름
        <input name="name" defaultValue={v.name} className={inputClass} />
      </label>
      {e?.name && <p className={errorClass}>{e.name}</p>}

      <label className="flex flex-col gap-1">
        연락처
        <input
          name="phone"
          type="tel"
          placeholder="010-1234-5678"
          defaultValue={v.phone}
          className={inputClass}
        />
      </label>
      {e?.phone && <p className={errorClass}>{e.phone}</p>}

      <label className="flex flex-col gap-1">
        주소
        <input name="address" defaultValue={v.address} className={inputClass} />
      </label>
      {e?.address && <p className={errorClass}>{e.address}</p>}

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
          {pending ? "저장 중..." : "저장하기"}
        </button>
      </div>
    </form>
  );
}
