"use server";

import { createClient as createCheckClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// 시연 버튼이 정해진 비밀번호로 로그인하므로 바꾸지 못하게 막음
const PROTECTED_EMAILS = ["user@fitza.com", "demo@fitza.com"];

type Field = "current" | "next" | "confirm" | "form";

export type PasswordState = {
  ok?: boolean;
  errors?: Partial<Record<Field, string>>;
};

export async function changePassword(
  _prev: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  // 1. 로그인 확인
  const user = await requireUser("/mypage/password");
  if (PROTECTED_EMAILS.includes(user.email)) {
    return {
      errors: { form: "시연용 계정은 비밀번호를 바꿀 수 없어요." },
    };
  }

  // 2. 입력값 검사
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const errors: PasswordState["errors"] = {};
  if (!current) errors.current = "현재 비밀번호를 입력해 주세요.";
  if (next.length < 8) errors.next = "비밀번호는 8자 이상이어야 해요.";
  else if (next === current)
    errors.next = "현재 비밀번호와 다른 비밀번호를 입력해 주세요.";
  if (next !== confirm) errors.confirm = "비밀번호가 서로 달라요.";
  if (Object.keys(errors).length > 0) return { errors };

  // 3. 현재 비밀번호가 맞는지 확인 (지금 로그인 상태는 건드리지 않음)
  const checker = createCheckClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error: checkError } = await checker.auth.signInWithPassword({
    email: user.email,
    password: current,
  });
  if (checkError) {
    if (checkError.code === "invalid_credentials") {
      return { errors: { current: "현재 비밀번호가 맞지 않아요." } };
    }
    console.error("비밀번호 확인 실패:", checkError.message);
    return {
      errors: { form: "확인하지 못했어요. 잠시 후 다시 시도해 주세요." },
    };
  }
  await checker.auth.signOut({ scope: "local" }); // 확인용 로그인 정리

  // 4. 새 비밀번호로 변경
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: next,
    current_password: current,
  });
  if (error) {
    console.error("비밀번호 변경 실패:", error.message);
    return {
      errors: { form: "변경하지 못했어요. 다시 로그인한 뒤 시도해 주세요." },
    };
  }

  return { ok: true };
}
