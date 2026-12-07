import type { Metadata } from "next";
import { headers } from "next/headers";
import { RoomClient } from "@/components/RoomClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const cleanCode = decodeURIComponent(code).trim().toUpperCase();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const imageUrl = host
    ? `${proto}://${host}/images/couple-hero.png`
    : "/images/couple-hero.png";

  const title = `Mr. ❤️ Mrs. – Room ${cleanCode} | I Love You Mushkan`;
  const description =
    "I Love You Mushkan ❤️ Tap to join our private real-time online Couple Ludo game!";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: imageUrl, width: 1024, height: 1024, alt: "Mr. ❤️ Mrs. Couple Ludo" }],
    },
  };
}

export default async function RoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ autojoin?: string }>;
}) {
  const { code } = await params;
  const sp = await searchParams;
  const shouldAutoJoin = sp.autojoin === "1" || sp.autojoin === "true";
  return (
    <RoomClient
      initialCode={decodeURIComponent(code)}
      autoJoin={shouldAutoJoin}
    />
  );
}
