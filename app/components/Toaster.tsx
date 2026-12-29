"use client";

import { useEffect, useState } from "react";
import { TOAST_EVENT } from "@/lib/toast";

const SHOW_TIME = 2500; // 2.5초 뒤에 사라짐

export default function Toaster() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    const handleToast = (event: Event) => {
      setMessage((event as CustomEvent<string>).detail);
      // 새 알림이 오면 시간을 처음부터 다시 셈
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(""), SHOW_TIME);
    };

    window.addEventListener(TOAST_EVENT, handleToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, handleToast);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-8 z-[60] flex justify-center px-4"
    >
      {message && (
        <p className="rounded-lg bg-gray-900 px-5 py-3 text-sm text-white shadow-lg">
          {message}
        </p>
      )}
    </div>
  );
}
