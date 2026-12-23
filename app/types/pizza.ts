export type PizzaVariant = {
  id: string;
  size: string;
  option: string;
  price: number;
  total_weight_g: number;
  source_total_slices?: number;
  whole: {
    kcal: number;
    carbs_g: number;
    protein_g: number;
    fat_g: number;
    saturated_fat_g: number;
    sodium_mg: number;
    sugar_g: number;
  };
};
