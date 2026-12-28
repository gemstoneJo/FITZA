"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";

type Field = "name" | "phone" | "address" | "form";

export type EditState = {
  errors?: Partial<Record<Field, string>>;
  values?: { name: string; phone: string; address: string };
};

export async function updateProfile(
  _prev: EditState,
  formData: FormData,
): Promise<EditState> {
  // 1. 로그인 확인 (누구의 정보를 고칠지는 서버가 정함)
  const user = await requireUser("/mypage/edit");

  // 2. 입력값 꺼내기
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const values = { name, phone, address };

  // 3. 빈칸 검사
  const errors: EditState["errors"] = {};
  if (!name) errors.name = "이름을 입력해 주세요.";
  if (!phone) errors.phone = "연락처를 입력해 주세요.";
  if (!address) errors.address = "주소를 입력해 주세요.";
  if (Object.keys(errors).length > 0) return { errors, values };

  // 4. 내 정보만 DB에서 수정
  try {
    const result = await pool.query(
      "UPDATE profiles SET name = $1, phone = $2, address = $3 WHERE profile_id = $4",
      [name, phone, address, user.id],
    );
    if (result.rowCount === 0) {
      return { errors: { form: "회원정보를 찾을 수 없어요." }, values };
    }
  } catch (error) {
    console.error("회원정보 수정 실패:", error);
    return {
      errors: { form: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." },
      values,
    };
  }

  // 5. 저장된 화면을 버리고(헤더 이름 포함) 마이페이지로 이동
  revalidatePath("/", "layout");
  redirect("/mypage");
}
