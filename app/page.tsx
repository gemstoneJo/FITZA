import { Suspense } from "react";
import HomePage from "./components/HomePage";
import AuthMenu from "./components/AuthMenu";
import { getBadgeRules } from "@/lib/badges";
import { getSoldOutIds } from "@/lib/stock";

export const instant = false;

export default async function Page() {
  const badgeRules = await getBadgeRules();
  const soldOutIds = await getSoldOutIds();

  return (
    <HomePage
      badgeRules={badgeRules}
      soldOutIds={soldOutIds}
      authMenu={
        //쿠키를 읽는 부품이라 Suspense로 감쌈 (cacheComponents 설정 때문)
        <Suspense fallback={null}>
          <AuthMenu />
        </Suspense>
      }
    />
  );
}
