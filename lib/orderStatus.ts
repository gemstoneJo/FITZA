// DB에 저장된 상태
export const statusLabels: Record<string, string> = {
  PAID: "결제 완료",
  DELIVERING: "배달중",
  DELIVERED: "배달완료",
  CANCELED: "취소",
};

// 지금 상태 → 다음 상태
export const nextStatus: Record<string, string> = {
  PAID: "DELIVERING",
  DELIVERING: "DELIVERED",
};
