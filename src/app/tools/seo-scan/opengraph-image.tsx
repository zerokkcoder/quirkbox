import { ImageResponse } from "next/og";
import { OGCard } from "@/components/shared/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <OGCard
      title="SEO, GEO & AEO Scanner"
      description="Audit pages for search, AI answers and generative engines. Free, bilingual, no email gate."
      footer="Live URL or pasted HTML · export & compare"
      accent="#1D4ED8"
    />,
    size
  );
}
