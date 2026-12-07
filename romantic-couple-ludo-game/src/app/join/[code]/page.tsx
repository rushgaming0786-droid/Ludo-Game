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

  const title = `Join My Ludo Room (${cleanCode}) – Mr. ❤️ Mrs.`;
  const description =
    "I Love You Mushkan ❤️ Tap this private link to jump straight into our Couple Ludo game together!";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: imageUrl, width: 1024, height: 1024, alt: "Mr. ❤️ Mrs. Couple Ludo" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function DirectJoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <RoomClient initialCode={decodeURIComponent(code)} autoJoin />;
}
