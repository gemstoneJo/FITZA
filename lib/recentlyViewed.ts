import { createClient } from "@/lib/supabase/client";

// 비회원은 공통 키, 회원은 계정별 키 사용
export async function getRecentStorageKey(): Promise<string> {
  const supabase = createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return "fitza-recently-viewed-guest";
  }

  return `fitza-recently-viewed-${user.id}`;
}
