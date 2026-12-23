"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type LoginState = { error?: string; email?: string };

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "이메일과 비밀번호를 입력해 주세요.", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // 이메일이 없는지, 비번이 틀렸는지 구분해서 알려주지 않음(보안상 같은 문구)
    return { error: "이메일 또는 비밀번호가 맞지 않아요.", email };
  }
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout"); // 모든 페이지의 저장된 화면 버리기
  redirect("/");
}

/** 우리 사이트 안 주소(/로 시작)만 허용. 다른 사이트로 튕기는 공격 방지 */
function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

// 시연용이라 비밀번호를 코드에 적어둠. 실제 서비스라면 이렇게 하면 안됨
const DEMO_EMAILS = {
  user: "user@fitza.com", // 일반 회원
  demo: "demo@fitza.com", // 시연용 회원 (인바디 샘플)
} as const;
const DEMO_PASSWORD = "fitza-demo-1234";

export async function demoLogin(formData: FormData) {
  const type = formData.get("type") === "demo" ? "demo" : "user";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: DEMO_EMAILS[type],
    password: DEMO_PASSWORD,
  });
  if (error)
    throw new Error("시연용 계정이 아직 없어요. 8번에서 먼저 만들어주세요.");
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}
