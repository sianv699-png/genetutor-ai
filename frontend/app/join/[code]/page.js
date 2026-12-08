import { Suspense } from "react";
import { PageLoader } from "@/components/PageState";
import JoinClient from "./JoinClient";

export const metadata = { title: "Приглашение в класс" };

// Код класса известен только в браузере: клиентская часть в Suspense (иначе next build не пройдёт)
export default function JoinPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <JoinClient />
    </Suspense>
  );
}
