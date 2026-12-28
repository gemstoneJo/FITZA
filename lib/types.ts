// 관리자용 타입 선언
// 메뉴 아이디, 메뉴명, 브랜드명, 카테고리, 가격, 가능한 옵션 수, 상태, 재고
export type AdminMenu = {
  menu_id: string;
  name: string; // 메뉴명
  brand: string;
  category: string;
  price: number;
  option_count: string;
  status: string;
  stock: number | null;
  image_url: string | null;
};

// 상품 수정 타입 지정
export type AdminMenuEdit = {
  menu_id: string;
  name: string;
  description: string | null;
  price: number;
  status: string;
  stock: number | null;
  total_weight_g: string | null;
  kcal: string;
  protein_g: string;
  saturated_fat_g: string;
  sodium_mg: string;
  sugar_g: string;
  carbs_g: string;
  fat_g: string;
};

// 관리자 주문 목록
export type AdminOrder = {
  order_id: string;
  ordered_at: Date;
  total_price: number;
  status: string;
};

// 토핑 목록 추가
export type AdminTopping = {
  topping_id: string;
  name: string;
  price: number;
  weight_g: number;
  kcal: string;
  protein_g: string;
  saturated_fat_g: string;
  sodium_mg: string;
  sugar_g: string;
  carbs_g: string;
  fat_g: string;
  image_url: string | null;
  stock: number | null;
};

// 배지 기준
export type BadgeRule = {
  badge: string;
  label: string;
  nutrient: "kcal" | "protein_g";
  comparison: "<=" | ">=";
  threshold: string;
};
// 관리자 주문 상세
export type AdminOrderDetail = AdminOrder & {
  receiver_name: string;
  phone: string;
  address: string;
  request_note: string | null;
  payment_method: string;
  delivery_fee: number;
};

// 관리자 주문 상품
export type AdminOrderItem = {
  order_item_id: string;
  name: string;
  size: string | null;
  option: string | null;
  quantity: number;
  unit_price: number;
  toppings: string | null;
  new_toppings: Record<string, number>;
  sides: Record<string, number>;
  drinks: Record<string, number>;
};
