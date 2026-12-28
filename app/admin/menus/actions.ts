"use server";

import { pool } from "@/lib/db";
import { DatabaseError } from "pg";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";

export async function createMenu(
  prevState: string,
  formData: FormData,
): Promise<string> {
  // 관리자 권한 확인 후 상품 등록 요청 처리
  await requireAdmin();

  const menu_id = String(formData.get("menu_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const brand = String(formData.get("brand") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const price = String(formData.get("price") ?? "").trim();
  const kcal = String(formData.get("kcal") ?? "").trim();
  const protein_g = String(formData.get("protein_g") ?? "").trim();
  const saturated_fat_g = String(formData.get("saturated_fat_g") ?? "").trim();
  const sodium_mg = String(formData.get("sodium_mg") ?? "").trim();
  const sugar_g = String(formData.get("sugar_g") ?? "").trim();
  const carbs_g = String(formData.get("carbs_g") ?? "").trim();
  const fat_g = String(formData.get("fat_g") ?? "").trim();

  // 선택 칸: 비우면 null
  const subcategory = String(formData.get("subcategory") ?? "").trim() || null;
  const description = String(formData.get("description") ?? "").trim() || null;
  const size = String(formData.get("size") ?? "").trim() || null;
  const option = String(formData.get("option") ?? "").trim() || null;
  const total_weight_g =
    String(formData.get("total_weight_g") ?? "").trim() || null;
  const volume_ml = String(formData.get("volume_ml") ?? "").trim() || null;

  if (
    !menu_id ||
    !name ||
    !brand ||
    !category ||
    !price ||
    !kcal ||
    !protein_g ||
    !saturated_fat_g ||
    !sodium_mg ||
    !sugar_g ||
    !carbs_g ||
    !fat_g
  ) {
    return "올바르지 않은 정보입니다. 다시 상품을 등록해주세요.";
  }

  // 숫자 칸: 숫자가 아니거나 0보다 작으면 막기
  const numbers = [
    price,
    kcal,
    protein_g,
    saturated_fat_g,
    sodium_mg,
    sugar_g,
    carbs_g,
    fat_g,
  ];
  for (const value of numbers) {
    if (Number.isNaN(Number(value)) || Number(value) < 0) {
      return "가격과 영양성분은 0 이상의 숫자로 입력해 주세요.";
    }
  }

  if (!Number.isInteger(Number(price)))
    return "가격은 원 단위 정수로 입력해 주세요.";

  for (const value of [total_weight_g, volume_ml]) {
    if (value !== null && (Number.isNaN(Number(value)) || Number(value) < 0)) {
      return "무게와 용량은 0 이상의 숫자로 입력해 주세요.";
    }
  }

  const brands = ["도미노피자", "노모어피자", "피자스쿨", "공통"];
  const categories = ["피자", "사이드", "음료"];

  if (!brands.includes(brand)) return "브랜드를 다시 골라 주세요.";
  if (!categories.includes(category)) return "카테고리를 다시 골라 주세요.";

  if (!/^[a-z0-9-]+$/.test(menu_id))
    return "상품 id는 영어 소문자, 숫자, -만 쓸 수 있어요.";

  // 디비 넣기: 연결 하나를 빌려서 세 쿼리를 한 묶음으로 (트랜잭션)
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `INSERT INTO menus (menu_id, name, brand, category, subcategory, description)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [menu_id, name, brand, category, subcategory, description],
    );

    await client.query(
      `INSERT INTO menu_variants (
         variant_id, menu_id, size, option, price, total_weight_g, volume_ml,
         kcal, protein_g, saturated_fat_g, sodium_mg, sugar_g, carbs_g, fat_g
       ) VALUES ($1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        menu_id,
        size,
        option,
        price,
        total_weight_g,
        volume_ml,
        kcal,
        protein_g,
        saturated_fat_g,
        sodium_mg,
        sugar_g,
        carbs_g,
        fat_g,
      ],
    );

    await client.query(
      "UPDATE menus SET default_variant_id = $1 WHERE menu_id = $1",
      [menu_id],
    );

    await client.query("COMMIT");
  } catch (error) {
    // 중간에 하나라도 실패하면 묶음 전체 취소
    await client.query("ROLLBACK");

    // 중복 상품 아이디 방지
    if (error instanceof DatabaseError && error.code === "23505") {
      return "이미 있는 상품 id입니다. 다른 id를 입력해 주세요.";
    }
    console.error(error);
    return "상품 등록에 실패했습니다.";
  } finally {
    // 성공이든 실패든 빌린 연결 돌려주기
    client.release();
  }

  revalidatePath("/admin/menus");
  redirect("/admin/menus");
}
// 상품 수정
export async function updateMenu(
  prevState: string,
  formData: FormData,
): Promise<string> {
  await requireAdmin();

  const menu_id = String(formData.get("menu_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const price = String(formData.get("price") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const stock = String(formData.get("stock") ?? "").trim() || null;
  const total_weight_g =
    String(formData.get("total_weight_g") ?? "").trim() || null;
  const kcal = String(formData.get("kcal") ?? "").trim();
  const protein_g = String(formData.get("protein_g") ?? "").trim();
  const saturated_fat_g = String(formData.get("saturated_fat_g") ?? "").trim();
  const sodium_mg = String(formData.get("sodium_mg") ?? "").trim();
  const sugar_g = String(formData.get("sugar_g") ?? "").trim();
  const carbs_g = String(formData.get("carbs_g") ?? "").trim();
  const fat_g = String(formData.get("fat_g") ?? "").trim();

  if (!menu_id || !name || !price) return "메뉴명과 가격을 입력해 주세요.";
  if (!Number.isInteger(Number(price)) || Number(price) < 0)
    return "가격은 0 이상의 정수로 입력해 주세요.";
  if (stock !== null && (!Number.isInteger(Number(stock)) || Number(stock) < 0))
    return "재고는 0 이상의 정수로 입력해 주세요.";
  if (!["판매 중", "품절", "판매 중지"].includes(status))
    return "상태를 다시 골라 주세요.";

  const nutrients = [
    kcal,
    protein_g,
    saturated_fat_g,
    sodium_mg,
    sugar_g,
    carbs_g,
    fat_g,
  ];
  for (const value of nutrients) {
    if (!value || Number.isNaN(Number(value)) || Number(value) < 0)
      return "영양성분은 0 이상의 숫자로 입력해 주세요.";
  }
  if (
    total_weight_g !== null &&
    (Number.isNaN(Number(total_weight_g)) || Number(total_weight_g) < 0)
  )
    return "중량은 0 이상의 숫자로 입력해 주세요.";

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 첫 번째: 상품 표
    await client.query(
      `UPDATE menus
       SET name = $1, description = $2, status = $3, stock = $4
       WHERE menu_id = $5`,
      [name, description, status, stock, menu_id],
    );

    // 두 번째: 기본 옵션의 가격과 영양성분
    await client.query(
      `UPDATE menu_variants
       SET price = $1, total_weight_g = $3, kcal = $4, protein_g = $5,
           saturated_fat_g = $6, sodium_mg = $7, sugar_g = $8,
           carbs_g = $9, fat_g = $10
       WHERE variant_id = (
         SELECT default_variant_id FROM menus WHERE menu_id = $2
       )`,
      [
        price,
        menu_id,
        total_weight_g,
        kcal,
        protein_g,
        saturated_fat_g,
        sodium_mg,
        sugar_g,
        carbs_g,
        fat_g,
      ],
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    return "상품 수정에 실패했습니다.";
  } finally {
    client.release();
  }

  revalidatePath("/admin/menus");
  redirect("/admin/menus");
}

// 상품 삭제
export async function deleteMenu(
  prevState: string,
  formData: FormData,
): Promise<string> {
  await requireAdmin();
  const menu_id = String(formData.get("menu_id") ?? "").trim();

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 첫 번째: 기본 옵션 연결 끊기
    await client.query(
      `UPDATE menus SET default_variant_id = NULL WHERE menu_id = $1`,
      [menu_id],
    );

    // 두 번째: 옵션 지우기
    await client.query(`DELETE FROM menu_variants WHERE menu_id = $1`, [
      menu_id,
    ]);

    // 세 번째: 상품 지우기
    await client.query(`DELETE FROM menus WHERE menu_id = $1`, [menu_id]);

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    // 주문이나 장바구니에서 쓰는 상품은 DB가 삭제를 막음
    if (error instanceof DatabaseError && error.code === "23503")
      return "주문이나 장바구니에 있는 상품이라 삭제할 수 없어요. 판매 중지로 바꿔 주세요.";
    console.error(error);
    return "상품 삭제에 실패했습니다.";
  } finally {
    client.release();
  }

  revalidatePath("/admin/menus");
  return "";
}
