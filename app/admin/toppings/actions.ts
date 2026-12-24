"use server";

import { DatabaseError } from "pg";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { pool } from "@/lib/db";

// 폼에서 값 꺼내기 (앞뒤 빈칸 제거)
function getText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

// 폼 값을 SQL의 $1 ~ $12 순서대로 담기
function getValues(formData: FormData) {
  return [
    getText(formData, "topping_id"),
    getText(formData, "name"),
    getText(formData, "price"),
    getText(formData, "weight_g"),
    getText(formData, "kcal"),
    getText(formData, "protein_g"),
    getText(formData, "saturated_fat_g"),
    getText(formData, "sodium_mg"),
    getText(formData, "sugar_g"),
    getText(formData, "carbs_g"),
    getText(formData, "fat_g"),
    getText(formData, "image_url") || null,
    getText(formData, "stock") || null,
  ];
}

// 입력값 검사: 문제가 있으면 메시지, 없으면 빈 글자
function checkValues(formData: FormData) {
  if (!/^[a-z0-9-]+$/.test(getText(formData, "topping_id")))
    return "토핑 ID는 영어 소문자, 숫자, -만 쓸 수 있어요.";
  if (!getText(formData, "name")) return "토핑명을 입력해 주세요.";

  for (const key of ["price", "weight_g"]) {
    const value = getText(formData, key);
    if (!value || !Number.isInteger(Number(value)) || Number(value) < 0)
      return "가격과 중량은 0 이상의 정수로 입력해 주세요.";
  }

  const nutrients = [
    "kcal",
    "protein_g",
    "saturated_fat_g",
    "sodium_mg",
    "sugar_g",
    "carbs_g",
    "fat_g",
  ];
  for (const key of nutrients) {
    const value = getText(formData, key);
    if (!value || Number.isNaN(Number(value)) || Number(value) < 0)
      return "영양성분은 0 이상의 숫자로 입력해 주세요.";
  }

  const image_url = getText(formData, "image_url");
  if (image_url && !image_url.startsWith("/images/"))
    return "사진 주소는 /images/로 시작해야 해요.";

  const stock = getText(formData, "stock");
  if (stock && (!Number.isInteger(Number(stock)) || Number(stock) < 0))
    return "재고는 0 이상의 정수로 입력해 주세요.";

  return "";
}

// 토핑 등록
export async function createTopping(
  prevState: string,
  formData: FormData,
): Promise<string> {
  await requireAdmin();
  const message = checkValues(formData);
  if (message) return message;

  try {
    await pool.query(
      `INSERT INTO toppings (
         topping_id, name, price, weight_g, kcal, protein_g,
         saturated_fat_g, sodium_mg, sugar_g, carbs_g, fat_g, image_url,stock
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      getValues(formData),
    );
  } catch (error) {
    if (error instanceof DatabaseError && error.code === "23505")
      return "이미 있는 토핑 ID입니다.";
    console.error(error);
    return "토핑 등록에 실패했습니다.";
  }

  revalidatePath("/admin/toppings");
  redirect("/admin/toppings");
}

// 토핑 수정
export async function updateTopping(
  prevState: string,
  formData: FormData,
): Promise<string> {
  await requireAdmin();
  const message = checkValues(formData);
  if (message) return message;

  try {
    await pool.query(
      `UPDATE toppings
       SET name = $2, price = $3, weight_g = $4, kcal = $5, protein_g = $6,
           saturated_fat_g = $7, sodium_mg = $8, sugar_g = $9, carbs_g = $10,
           fat_g = $11, image_url = $12, stock = $13
       WHERE topping_id = $1`,
      getValues(formData),
    );
  } catch (error) {
    console.error(error);
    return "토핑 수정에 실패했습니다.";
  }

  revalidatePath("/admin/toppings");
  redirect("/admin/toppings");
}

// 토핑 삭제
export async function deleteTopping(
  prevState: string,
  formData: FormData,
): Promise<string> {
  await requireAdmin();

  try {
    await pool.query("DELETE FROM toppings WHERE topping_id = $1", [
      getText(formData, "topping_id"),
    ]);
  } catch (error) {
    // 주문이나 장바구니에서 쓰는 토핑은 DB가 삭제를 막음
    if (error instanceof DatabaseError && error.code === "23503")
      return "주문에 쓰인 토핑이라 삭제할 수 없어요.";
    console.error(error);
    return "토핑 삭제에 실패했습니다.";
  }

  revalidatePath("/admin/toppings");
  return "";
}
