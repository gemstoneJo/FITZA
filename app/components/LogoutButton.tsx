"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton() {
  // 로그아웃 진행 중인지 기억 (true면 버튼 막고 안내 화면 표시)
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    const supabase = createClient();

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("로그아웃 실패:", error.message);
      setLoggingOut(false);
      return;
    }

    // 0.6초 동안 안내 화면을 보여 준 뒤 페이지 전체 새로고침
    setTimeout(() => {
      window.location.replace("/");
    }, 600);
  };

  return (
    <>
      <button type="button" onClick={handleLogout} disabled={loggingOut}>
        {loggingOut ? "로그아웃 중..." : "로그아웃"}
      </button>

      {loggingOut && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="flex flex-col items-center gap-3 rounded-lg bg-white px-8 py-6 text-gray-800 shadow-lg">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
            <p>로그아웃 중이에요...</p>
          </div>
        </div>
      )}
    </>
  );
}
