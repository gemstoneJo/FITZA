import { notFound } from "next/navigation";
import "server-only";
import { pool } from "@/lib/db";
import pizzaData from "../../../data/Pizza.json";
import PizzaDetail from "./PizzaDetail";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

type MenuRow = {
  menu_id: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string | null;
  default_variant_id: string;
  image_url: string | null;
  description: string | null;
  status: string;
  stock: number | null;
};

type VariantRow = {
  variant_id: string;
  menu_id: string;
  size: string | null;
  option: string | null;
  price: number | string;
  total_weight_g: number | null;
  slices: number | null;
  kcal: number | string | null;
  carbs_g: number | string | null;
  protein_g: number | string | null;
  fat_g: number | string | null;
  saturated_fat_g: number | string | null;
  sodium_mg: number | string | null;
  sugar_g: number | string | null;
};

export default async function MenuDetailPage({ params }: PageProps) {
  const { id } = await params;

  const pizza = pizzaData.items.find((item) => item.id === id);

  if (!pizza) {
    notFound();
  }

  try {
    // PostgreSQL에서 상품 기본 정보 직접 조회
    const menuResult = await pool.query<MenuRow>(
      `
        SELECT
          menu_id,
          name,
          brand,
          category,
          subcategory,
          default_variant_id,
          image_url,
          description,
          status,
          stock
        FROM public.menus
        WHERE menu_id = $1
        LIMIT 1
      `,
      [id],
    );

    const menu = menuResult.rows[0];

    if (!menu) {
      notFound();
    }

    // PostgreSQL에서 상품 옵션 직접 조회
    const variantResult = await pool.query<VariantRow>(
      `
        SELECT
          variant_id,
          menu_id,
          size,
          option,
          price,
          total_weight_g,
          slices,
          kcal,
          carbs_g,
          protein_g,
          fat_g,
          saturated_fat_g,
          sodium_mg,
          sugar_g
        FROM public.menu_variants
        WHERE menu_id = $1
        ORDER BY variant_id
      `,
      [id],
    );

    const dbVariants = variantResult.rows;

    if (dbVariants.length === 0) {
      notFound();
    }

    const variants = dbVariants.map((dbVariant) => {
      const jsonVariant = pizza.variants.find(
        (variant) => variant.id === dbVariant.variant_id,
      );

      return {
        ...jsonVariant,
        id: dbVariant.variant_id,
        size: dbVariant.size ?? jsonVariant?.size,
        option: dbVariant.option ?? jsonVariant?.option,
        price: Number(dbVariant.price),
        total_weight_g:
          dbVariant.total_weight_g ?? jsonVariant?.total_weight_g ?? 0,
        whole: {
          kcal: Number(dbVariant.kcal ?? jsonVariant?.whole.kcal ?? 0),
          carbs_g: Number(dbVariant.carbs_g ?? jsonVariant?.whole.carbs_g ?? 0),
          protein_g: Number(
            dbVariant.protein_g ?? jsonVariant?.whole.protein_g ?? 0,
          ),
          fat_g: Number(dbVariant.fat_g ?? jsonVariant?.whole.fat_g ?? 0),
          saturated_fat_g: Number(
            dbVariant.saturated_fat_g ??
              jsonVariant?.whole.saturated_fat_g ??
              0,
          ),
          sodium_mg: Number(
            dbVariant.sodium_mg ?? jsonVariant?.whole.sodium_mg ?? 0,
          ),
          sugar_g: Number(dbVariant.sugar_g ?? jsonVariant?.whole.sugar_g ?? 0),
        },
      };
    });

    const defaultVariantId = variants.some(
      (variant) => variant.id === menu.default_variant_id,
    )
      ? menu.default_variant_id
      : variants[0].id;

    const mergedPizza = {
      ...pizza,
      id: menu.menu_id,
      name: menu.name,
      brand: menu.brand,
      category: menu.category,
      subcategory: menu.subcategory,
      default_variant_id: defaultVariantId,
      image_url: menu.image_url ?? "",
      description: menu.description ?? "",
      status: menu.status,
      stock: menu.stock ?? 0,
      variants,
    };

    return <PizzaDetail pizza={mergedPizza as typeof pizza} />;
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_NOT_FOUND") {
      throw error;
    }

    console.error("상품 상세 DB 조회 실패:", error);

    throw new Error(
      `상품 조회 실패: ${
        error instanceof Error ? error.message : "알 수 없는 DB 오류"
      }`,
    );
  }
}
