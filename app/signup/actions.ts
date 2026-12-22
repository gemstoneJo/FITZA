"use server";

import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";

type Field =
  | "email"
  | "name"
  | "phone"
  | "address"
  | "password"
  | "passwordConfirm"
  | "form";

export type SignupState = {
  errors?: Partial<Record<Field, string>>;
  values?: { email: string; name: string; phone: string; address: string };
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUPLICATE = "이미 가입된 이메일이에요.";

export async function signup(
  _prev: SignupState,
  formData: FormData,
): Promise<SignupState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const passwordConfirm = String(formData.get("passwordConfirm") ?? "");
  const values = { email, name, phone, address };

  // 1. 필수 입력값•이메일 형식 검증
  const errors: SignupState["errors"] = {};
  if (!email) errors.email = "이메일을 입력해 주세요.";
  else if (!EMAIL_REGEX.test(email))
    errors.email = "이메일 형식이 올바르지 않아요.";
  if (!name) errors.name = "이름을 입력해 주세요.";
  if (!phone) errors.phone = "연락처를 입력해 주세요.";
  if (!address) errors.address = "주소를 입력해 주세요.";
  if (password.length < 8) errors.password = "비밀번호는 8자 이상이어야 해요.";

  // 3. 비밀번호 확인
  if (password !== passwordConfirm)
    errors.passwordConfirm = "비밀번호가 서로 달라요.";

  if (Object.keys(errors).length > 0) return { errors, values };

  // 2. 이메일 중복 확인 (Supabase가 회원 이메일을 auth.users에 보관해요)
  const exists = await pool.query("SELECT 1 FROM auth.users WHERE email = $1", [
    email,
  ]);
  if (exists.rows.length > 0) return { errors: { email: DUPLICATE }, values };

  // Supabase에 회원 만들기 (비밀번호 암호화•저장은 Supabase가 해줌)
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    // 버튼을 아주 빨리 두 번 눌러도 Supabase가 한 번 더 막아줌
    if (error.code === "user_already_exists")
      return { errors: { email: DUPLICATE }, values };
    return { errors: { form: `가입에 실패했어요: ${error.message}` }, values };
  }

  // 우리 profiles 테이블에 추가 정보 저장 (profile_id + Supabase 회원 id)
  await pool.query(
    "INSERT INTO profiles (profile_id, name, phone, address) VALUES ($1, $2, $3, $4)",
    [data.user!.id, name, phone, address],
  );

  // Confirm email 이 꺼져 있으면 바로 로그인 상태
  redirect(data.session ? "/" : "/login");
}
