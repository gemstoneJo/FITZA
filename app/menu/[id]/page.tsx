import { notFound } from "next/navigation";
import pizzaData from "../../../data/Pizza.json";
import PizzaDetail from "./PizzaDetail";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function MenuDetailPage({ params }: PageProps) {
  const { id } = await params;

  const pizza = pizzaData.items.find((item) => item.id === id);

  if (!pizza) {
    notFound();
  }

  return <PizzaDetail pizza={pizza} />;
}
