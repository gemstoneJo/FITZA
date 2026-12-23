import { createClient } from "@/lib/supabase/client";

// 로그인한 사용자만 최근 본 상품 기록을 사용
export async function getRecentStorageKey(): Promise<string | null> {
  const supabase = createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return `fitza-recently-viewed-${user.id}`;
}
