export type CartItem = {
  cartId: string;
  pizzaId: string;
  variantId: string;
  pizzaQuantity: number;
  toppings: Record<string, number>;
  sides: Record<string, number>;
  drinks: Record<string, number>;
  unitPrice: number;
  totalPrice: number;
};
