"use server";

import "server-only";

import { createClient } from "@/lib/supabase/server";
import { pool } from "@/lib/db";

export type CheckoutOrderItem = {
  cartId?: string;
  pizzaId: string;
  pizzaName?: string;
  variantId: string;
  variantName?: string;
  pizzaQuantity: number;
  toppings?: Record<string, number>;
  sides?: Record<string, number>;
  drinks?: Record<string, number>;
  unitPrice: number;
  totalPrice: number;
};

export type CreateOrderInput = {
  items: CheckoutOrderItem[];
  recipient: string;
  phone: string;
  address: string;
  request?: string;
  paymentMethod: "card" | "easy";
  partySize?: number;
};

export type CreateOrderResult = {
  success: boolean;
  orderId?: number;
  message?: string;
};

export async function createOrder(
  input: CreateOrderInput,
): Promise<CreateOrderResult> {
  const {
    items,
    recipient,
    phone,
    address,
    request = "",
    paymentMethod,
    partySize = 1,
  } = input;

  // 기본 입력값 검증
  if (!items || items.length === 0) {
    return { success: false, message: "주문할 상품이 없습니다." };
  }

  if (!recipient?.trim() || !phone?.trim() || !address?.trim()) {
    return { success: false, message: "배송 정보를 확인해주세요." };
  }

  if (!["card", "easy"].includes(paymentMethod)) {
    return { success: false, message: "올바르지 않은 결제 방식입니다." };
  }

  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 99) {
    return { success: false, message: "인원수를 확인해주세요." };
  }

  for (const item of items) {
    if (
      !item.pizzaId ||
      !item.variantId ||
      !Number.isInteger(item.pizzaQuantity) ||
      item.pizzaQuantity < 1 ||
      !Number.isFinite(item.unitPrice) ||
      !Number.isFinite(item.totalPrice) ||
      item.unitPrice < 0 ||
      item.totalPrice < 0
    ) {
      return { success: false, message: "주문 상품 정보가 올바르지 않습니다." };
    }
  }

  const totalPrice = items.reduce((sum, item) => sum + item.totalPrice, 0);

  if (!Number.isSafeInteger(totalPrice) || totalPrice < 0) {
    return { success: false, message: "주문 금액을 확인해주세요." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { success: false, message: "로그인 정보를 확인할 수 없습니다." };
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 주문 기본 정보 저장
    const orderResult = await client.query(
      `
        INSERT INTO public.orders (
          user_id,
          status,
          total_price,
          address,
          phone,
          receiver_name,
          request_note,
          payment_method,
          delivery_fee,
          party_size
        )
        VALUES ($1, 'PAID', $2, $3, $4, $5, $6, $7, 0, $8)
        RETURNING order_id
      `,
      [
        user?.id ?? null,
        totalPrice,
        address.trim(),
        phone.trim(),
        recipient.trim(),
        request.trim() || null,
        paymentMethod,
        partySize,
      ],
    );

    const orderId = Number(orderResult.rows[0].order_id);

    // 주문 상품 상세 정보 저장
    for (const item of items) {
      await client.query(
        `
          INSERT INTO public.order_items (
            order_id,
            variant_id,
            quantity,
            unit_price,
            pizza_id,
            pizza_name,
            variant_name,
            toppings,
            sides,
            drinks,
            total_price
          )
          VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8::jsonb, $9::jsonb, $10::jsonb, $11
          )
        `,
        [
          orderId,
          item.variantId,
          item.pizzaQuantity,
          item.unitPrice,
          item.pizzaId,
          item.pizzaName ?? null,
          item.variantName ?? null,
          JSON.stringify(item.toppings ?? {}),
          JSON.stringify(item.sides ?? {}),
          JSON.stringify(item.drinks ?? {}),
          item.totalPrice,
        ],
      );
    }

    // 회원이라면 주문한 장바구니 항목 삭제
    if (user) {
      for (const item of items) {
        if (!item.cartId) {
          throw new Error("장바구니 상품 ID가 없습니다.");
        }

        const deleteResult = await client.query(
          `
            DELETE FROM public.carts
            WHERE user_id = $1
              AND cart_id = $2
          `,
          [user.id, item.cartId],
        );

        if (deleteResult.rowCount !== 1) {
          throw new Error("장바구니 상품 삭제에 실패했습니다.");
        }
      }
    }

    await client.query("COMMIT");

    return {
      success: true,
      orderId,
    };
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("주문 저장 오류:", error);

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "주문 처리 중 오류가 발생했습니다.",
    };
  } finally {
    client.release();
  }
}
