"use server";

import { createClient } from "@/lib/supabase/server";
import { pool } from "@/lib/db";
import { randomUUID } from "node:crypto";
import type { CartItem } from "../types/cart";
import { addOptions } from "@/lib/cart";

// 회원별 장바구니 조회
export async function getMemberCart(): Promise<{
  cart: CartItem[];
  totalAmount: number;
} | null> {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const result = await pool.query(
    `
    SELECT
      cart_id AS "cartId",
      pizza_id AS "pizzaId",
      variant_id AS "variantId",
      pizza_quantity AS "pizzaQuantity",
      toppings,
      sides,
      drinks,
      unit_price AS "unitPrice",
      total_price AS "totalPrice"
    FROM public.carts
    WHERE user_id = $1
    ORDER BY created_at ASC
    `,
    [user.id],
  );

  const cart: CartItem[] = result.rows.map((row) => ({
    cartId: row.cartId,
    pizzaId: row.pizzaId,
    variantId: row.variantId,
    pizzaQuantity: row.pizzaQuantity,
    toppings: row.toppings,
    sides: row.sides,
    drinks: row.drinks,
    unitPrice: row.unitPrice,
    totalPrice: row.totalPrice,
  }));

  return {
    cart,
    totalAmount: cart.reduce((sum, item) => sum + item.totalPrice, 0),
  };
}

// 회원 장바구니 상품 추가
export async function addMemberCart(
  newItem: CartItem,
): Promise<boolean | null> {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [user.id]);

    const existingResult = await client.query(
      `
      SELECT cart_id, sides, drinks
      FROM public.carts
      WHERE user_id = $1
        AND pizza_id = $2
        AND variant_id = $3
        AND toppings = $4::jsonb
      LIMIT 1
      FOR UPDATE
      `,
      [
        user.id,
        newItem.pizzaId,
        newItem.variantId,
        JSON.stringify(newItem.toppings),
      ],
    );

    if (existingResult.rows.length > 0) {
      const existing = existingResult.rows[0];

      await client.query(
        `
        UPDATE public.carts
        SET
          pizza_quantity = pizza_quantity + $1,
          total_price = total_price + $2,
          sides = $5::jsonb,
          drinks = $6::jsonb,
          updated_at = NOW()
        WHERE user_id = $3
          AND cart_id = $4
        `,
        [
          newItem.pizzaQuantity,
          newItem.totalPrice,
          user.id,
          existing.cart_id,
          JSON.stringify(addOptions(existing.sides, newItem.sides)),
          JSON.stringify(addOptions(existing.drinks, newItem.drinks)),
        ],
      );
    } else {
      await client.query(
        `
        INSERT INTO public.carts (
          user_id, cart_id, pizza_id, variant_id,
          pizza_quantity, toppings, sides, drinks,
          unit_price, total_price
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `,
        [
          user.id,
          newItem.cartId,
          newItem.pizzaId,
          newItem.variantId,
          newItem.pizzaQuantity,
          JSON.stringify(newItem.toppings),
          JSON.stringify(newItem.sides),
          JSON.stringify(newItem.drinks),
          newItem.unitPrice,
          newItem.totalPrice,
        ],
      );
    }

    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("회원 장바구니 저장 실패:", error);
    throw new Error("장바구니 저장에 실패했습니다.");
  } finally {
    client.release();
  }
}

// 비회원 장바구니를 회원 장바구니에 합치기
export async function mergeGuestCart(guestCart: CartItem[]): Promise<boolean> {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return false;

  if (!Array.isArray(guestCart)) return false;

  if (guestCart.length === 0) return true;

  // 전달된 장바구니 데이터 검증
  for (const item of guestCart) {
    if (
      !item ||
      typeof item.pizzaId !== "string" ||
      typeof item.variantId !== "string" ||
      !Number.isInteger(item.pizzaQuantity) ||
      item.pizzaQuantity < 1 ||
      !Number.isInteger(item.unitPrice) ||
      item.unitPrice < 0 ||
      !Number.isInteger(item.totalPrice) ||
      item.totalPrice < 0 ||
      typeof item.toppings !== "object" ||
      item.toppings === null ||
      Array.isArray(item.toppings) ||
      typeof item.sides !== "object" ||
      item.sides === null ||
      Array.isArray(item.sides) ||
      typeof item.drinks !== "object" ||
      item.drinks === null ||
      Array.isArray(item.drinks)
    ) {
      return false;
    }
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 같은 회원의 장바구니 병합 작업 동시 실행 방지
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [user.id]);

    for (const item of guestCart) {
      const existingResult = await client.query(
        `
        SELECT cart_id, sides, drinks
        FROM public.carts
        WHERE user_id = $1
          AND pizza_id = $2
          AND variant_id = $3
          AND toppings = $4::jsonb
        LIMIT 1
        FOR UPDATE
        `,
        [user.id, item.pizzaId, item.variantId, JSON.stringify(item.toppings)],
      );

      if (existingResult.rows.length > 0) {
        const existing = existingResult.rows[0];

        // 같은 피자와 토핑이면 수량, 금액, 사이드·음료 개수 합산
        await client.query(
          `
          UPDATE public.carts
          SET
            pizza_quantity = pizza_quantity + $1,
            total_price = total_price + $2,
            sides = $5::jsonb,
            drinks = $6::jsonb,
            updated_at = NOW()
          WHERE user_id = $3
            AND cart_id = $4
          `,
          [
            item.pizzaQuantity,
            item.totalPrice,
            user.id,
            existing.cart_id,
            JSON.stringify(addOptions(existing.sides, item.sides)),
            JSON.stringify(addOptions(existing.drinks, item.drinks)),
          ],
        );
      } else {
        // 새로운 상품이면 회원 장바구니에 추가
        await client.query(
          `
          INSERT INTO public.carts (
            user_id, cart_id, pizza_id, variant_id,
            pizza_quantity, toppings, sides, drinks,
            unit_price, total_price
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          `,
          [
            user.id,
            randomUUID(),
            item.pizzaId,
            item.variantId,
            item.pizzaQuantity,
            JSON.stringify(item.toppings),
            JSON.stringify(item.sides),
            JSON.stringify(item.drinks),
            item.unitPrice,
            item.totalPrice,
          ],
        );
      }
    }

    await client.query("COMMIT");

    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("비회원 장바구니 병합 실패:", error);
    return false;
  } finally {
    client.release();
  }
}

// 회원 장바구니 수량 변경
export async function updateMemberCartQuantity(
  cartId: string,
  pizzaQuantity: number,
  totalPrice: number,
): Promise<boolean> {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return false;

  if (
    !Number.isInteger(pizzaQuantity) ||
    pizzaQuantity < 1 ||
    !Number.isInteger(totalPrice) ||
    totalPrice < 0
  ) {
    return false;
  }

  const result = await pool.query(
    `
    UPDATE public.carts
    SET
      pizza_quantity = $1,
      total_price = $2,
      updated_at = NOW()
    WHERE user_id = $3
      AND cart_id = $4
    `,
    [pizzaQuantity, totalPrice, user.id, cartId],
  );

  return (result.rowCount ?? 0) > 0;
}

// 회원 장바구니 상품 삭제
export async function removeMemberCart(cartId: string): Promise<boolean> {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return false;

  const result = await pool.query(
    `
    DELETE FROM public.carts
    WHERE user_id = $1
      AND cart_id = $2
    `,
    [user.id, cartId],
  );

  return (result.rowCount ?? 0) > 0;
}

// 회원 장바구니 전체 비우기
export async function clearMemberCart(): Promise<boolean> {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return false;

  await pool.query(
    `
    DELETE FROM public.carts
    WHERE user_id = $1
    `,
    [user.id],
  );

  return true;
}
