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
  totalPrice?: number;
  message?: string;
};

export type SideDrinkInventory = {
  menuId: string;
  name: string;
  category: string;
  imageUrl: string | null;
  description: string | null;
  status: string;
  stock: number | null;
  variantId: string;
  price: number;
  volumeMl: number | null;
};

/**
 * 사이드 및 음료 DB 정보 조회
 */
export async function getSideDrinkInventory(): Promise<SideDrinkInventory[]> {
  try {
    const result = await pool.query(
      `
        SELECT
          m.menu_id,
          m.name,
          m.category,
          m.image_url,
          m.description,
          m.status,
          m.stock,
          v.variant_id,
          v.price,
          v.volume_ml
        FROM public.menus m
        INNER JOIN public.menu_variants v
          ON v.menu_id = m.menu_id
        WHERE m.category IN ('사이드', '음료')
        ORDER BY m.category, m.name
      `,
    );

    return result.rows.map((row) => ({
      menuId: String(row.menu_id),
      name: String(row.name),
      category: String(row.category),
      imageUrl: row.image_url ?? null,
      description: row.description ?? null,
      status: String(row.status),
      stock: row.stock === null ? null : Number(row.stock),
      variantId: String(row.variant_id),
      price: Number(row.price),
      volumeMl: row.volume_ml === null ? null : Number(row.volume_ml),
    }));
  } catch (error) {
    console.error("사이드·음료 조회 오류:", error);
    throw new Error("사이드 및 음료 정보를 불러오지 못했습니다.");
  }
}

/**
 * 주문 생성
 */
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

  if (!items?.length) {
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

  const optionMaps = ["toppings", "sides", "drinks"] as const;

  for (const item of items) {
    if (
      !item.pizzaId ||
      !item.variantId ||
      !Number.isInteger(item.pizzaQuantity) ||
      item.pizzaQuantity < 1 ||
      !Number.isSafeInteger(item.unitPrice) ||
      !Number.isSafeInteger(item.totalPrice) ||
      item.unitPrice < 0 ||
      item.totalPrice < 0
    ) {
      return {
        success: false,
        message: "주문 상품 정보가 올바르지 않습니다.",
      };
    }

    for (const key of optionMaps) {
      for (const [id, quantity] of Object.entries(item[key] ?? {})) {
        if (!id || !Number.isInteger(quantity) || quantity < 0) {
          return {
            success: false,
            message: "상품 옵션 수량이 올바르지 않습니다.",
          };
        }
      }
    }
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return {
      success: false,
      message: "로그인 정보를 확인할 수 없습니다.",
    };
  }

  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    // 피자, 사이드, 음료별 필요한 재고 합산
    const requiredStock = new Map<string, number>();

    function addRequiredStock(id: string, quantity: number) {
      if (quantity <= 0) return;

      requiredStock.set(id, (requiredStock.get(id) ?? 0) + quantity);
    }

    for (const item of items) {
      addRequiredStock(item.pizzaId, item.pizzaQuantity);

      for (const [id, quantity] of Object.entries(item.sides ?? {})) {
        addRequiredStock(id, quantity);
      }

      for (const [id, quantity] of Object.entries(item.drinks ?? {})) {
        addRequiredStock(id, quantity);
      }
    }

    // 동일한 순서로 재고 잠금
    const sortedMenuIds = [...requiredStock.keys()].sort();

    // 재고 및 판매 상태 확인
    for (const menuId of sortedMenuIds) {
      const result = await client.query(
        `
          SELECT menu_id, name, category, status, stock
          FROM public.menus
          WHERE menu_id = $1
          FOR UPDATE
        `,
        [menuId],
      );

      if (result.rowCount !== 1) {
        throw new Error("주문 상품 정보를 찾을 수 없습니다.");
      }

      const menu = result.rows[0];
      const needed = requiredStock.get(menuId)!;

      if (menu.status !== "판매 중") {
        throw new Error(`${menu.name} 상품은 현재 판매 중이 아닙니다.`);
      }

      if (menu.stock === null || Number(menu.stock) < needed) {
        throw new Error(
          `${menu.name} 재고가 부족합니다. 필요한 수량: ${needed}개`,
        );
      }
    }

    // 피자 옵션 확인
    for (const item of items) {
      const variantResult = await client.query(
        `
          SELECT variant_id, price
          FROM public.menu_variants
          WHERE variant_id = $1
            AND menu_id = $2
        `,
        [item.variantId, item.pizzaId],
      );

      if (variantResult.rowCount !== 1) {
        throw new Error("피자 옵션 정보를 확인할 수 없습니다.");
      }
    }

    // 사이드·음료 DB 가격 및 종류 확인
    const optionPrices = new Map<string, number>();

    const optionIds = new Set<string>();

    for (const item of items) {
      for (const [id, quantity] of Object.entries(item.sides ?? {})) {
        if (quantity > 0) optionIds.add(id);
      }

      for (const [id, quantity] of Object.entries(item.drinks ?? {})) {
        if (quantity > 0) optionIds.add(id);
      }
    }

    for (const optionId of [...optionIds].sort()) {
      const optionResult = await client.query(
        `
          SELECT
            m.menu_id,
            m.name,
            m.category,
            m.status,
            m.stock,
            v.variant_id,
            v.price
          FROM public.menu_variants v
          INNER JOIN public.menus m
            ON m.menu_id = v.menu_id
          WHERE v.variant_id = $1
            AND m.menu_id = $1
        `,
        [optionId],
      );

      if (optionResult.rowCount !== 1) {
        throw new Error("사이드 또는 음료 옵션 정보를 확인할 수 없습니다.");
      }

      const option = optionResult.rows[0];

      if (!["사이드", "음료"].includes(option.category)) {
        throw new Error("올바르지 않은 사이드·음료 상품입니다.");
      }

      if (option.status !== "판매 중") {
        throw new Error(`${option.name} 상품은 현재 판매 중이 아닙니다.`);
      }

      optionPrices.set(optionId, Number(option.price));
    }

    // DB 가격을 기준으로 주문 금액 계산
    let totalPrice = 0;

    for (const item of items) {
      let expectedItemTotal = item.unitPrice * item.pizzaQuantity;

      for (const [id, quantity] of Object.entries(item.sides ?? {})) {
        if (quantity > 0) {
          const price = optionPrices.get(id);

          if (price === undefined) {
            throw new Error("사이드 가격을 확인할 수 없습니다.");
          }

          expectedItemTotal += price * quantity;
        }
      }

      for (const [id, quantity] of Object.entries(item.drinks ?? {})) {
        if (quantity > 0) {
          const price = optionPrices.get(id);

          if (price === undefined) {
            throw new Error("음료 가격을 확인할 수 없습니다.");
          }

          expectedItemTotal += price * quantity;
        }
      }

      if (
        !Number.isSafeInteger(expectedItemTotal) ||
        expectedItemTotal !== item.totalPrice
      ) {
        throw new Error(
          "상품 가격이 변경되었거나 주문 금액이 일치하지 않습니다. 장바구니를 확인해주세요.",
        );
      }

      totalPrice += expectedItemTotal;
    }

    if (!Number.isSafeInteger(totalPrice) || totalPrice < 0) {
      throw new Error("주문 금액을 확인해주세요.");
    }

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

    // 주문 상품 저장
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

    // 피자, 사이드, 음료 재고 차감
    for (const menuId of sortedMenuIds) {
      const quantity = requiredStock.get(menuId)!;

      const updateResult = await client.query(
        `
          UPDATE public.menus
          SET stock = stock - $1
          WHERE menu_id = $2
            AND status = '판매 중'
            AND stock >= $1
        `,
        [quantity, menuId],
      );

      if (updateResult.rowCount !== 1) {
        throw new Error("재고 차감에 실패했습니다. 다시 주문해주세요.");
      }
    }

    // 회원 장바구니 삭제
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
    transactionStarted = false;

    return {
      success: true,
      orderId,
      totalPrice,
    };
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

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
