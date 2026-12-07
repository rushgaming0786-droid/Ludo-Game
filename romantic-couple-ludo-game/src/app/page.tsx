import { Suspense } from "react";
import { WelcomeClient } from "@/components/WelcomeClient";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center text-sm font-semibold text-[#8A5A6E]">
          Loading Mr. ❤️ Mrs. Ludo...
        </div>
      }
    >
      <WelcomeClient />
    </Suspense>
  );
}
