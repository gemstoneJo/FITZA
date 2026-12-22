"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function adminLogout() {
  const supabase = await createClient();

  // Supabase 로그인 세션 종료.
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error("로그아웃에 실패했습니다.");

  redirect("/login");
}
