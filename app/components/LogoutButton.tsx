"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton() {
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = createClient();

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("로그아웃 실패:", error.message);
      return;
    }

    router.replace("/");
    router.refresh();
  };

  return (
    <button type="button" onClick={handleLogout}>
      로그아웃
    </button>
  );
}
