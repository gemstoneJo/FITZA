import { Suspense } from "react";
import HomePage from "./components/HomePage";
import AuthMenu from "./components/AuthMenu";

export default function Page() {
  return (
    <HomePage
      authMenu={
        //쿠키를 읽는 부품이라 Suspense로 감쌈 (cacheComponents 설정 때문)
        <Suspense fallback={null}>
          <AuthMenu />
        </Suspense>
      }
    />
  );
}
