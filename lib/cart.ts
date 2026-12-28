import type { CartItem } from "../app/types/cart";

const CART_STORAGE_KEY = "fitza-cart";

// 장바구니 불러오기
export function getCart(): CartItem[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const savedCart = localStorage.getItem(CART_STORAGE_KEY);

    if (!savedCart) {
      return [];
    }

    return JSON.parse(savedCart) as CartItem[];
  } catch (error) {
    console.error("장바구니 불러오기 실패:", error);
    return [];
  }
}

// 장바구니 저장하기
export function saveCart(cart: CartItem[]): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));

    // 장바구니 변경 사실을 다른 컴포넌트에 알리기
    window.dispatchEvent(new Event("cart-updated"));
  } catch (error) {
    console.error("장바구니 저장 실패:", error);
  }
}

// 옵션 구성이 같은지 확인하기
function isSameOptions(
  first: Record<string, number>,
  second: Record<string, number>,
): boolean {
  const firstKeys = Object.keys(first).sort();
  const secondKeys = Object.keys(second).sort();

  if (firstKeys.length !== secondKeys.length) {
    return false;
  }

  return firstKeys.every(
    (key, index) => key === secondKeys[index] && first[key] === second[key],
  );
}

// 장바구니에 상품 추가하기
export function addToCart(newItem: CartItem): CartItem[] {
  const cart = getCart();

  const existingItem = cart.find(
    (item) =>
      item.pizzaId === newItem.pizzaId &&
      item.variantId === newItem.variantId &&
      isSameOptions(item.toppings, newItem.toppings) &&
      isSameOptions(item.sides, newItem.sides) &&
      isSameOptions(item.drinks, newItem.drinks),
  );

  let updatedCart: CartItem[];

  if (existingItem) {
    // 같은 상품과 옵션이면 수량 및 금액 합산
    updatedCart = cart.map((item) =>
      item.cartId === existingItem.cartId
        ? {
            ...item,
            pizzaQuantity: item.pizzaQuantity + newItem.pizzaQuantity,
            totalPrice: item.totalPrice + newItem.totalPrice,
          }
        : item,
    );
  } else {
    // 다른 상품 또는 옵션이면 새로운 항목 추가
    updatedCart = [...cart, newItem];
  }

  saveCart(updatedCart);

  return updatedCart;
}

// 사이드·음료 개수 합치기
export function addOptions(
  first: Record<string, number>,
  second: Record<string, number>,
): Record<string, number> {
  const result = { ...first };
  for (const [id, quantity] of Object.entries(second)) {
    result[id] = (result[id] ?? 0) + quantity;
  }
  return result;
}
