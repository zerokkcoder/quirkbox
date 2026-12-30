import { ImageResponse } from "next/og";
import { OGCard } from "@/components/shared/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <OGCard
      title="Landed Cost Calculator"
      description="Price, discount, shipping, tax and live FX — see the real CNY total."
      footer="Private by design · no uploads"
      accent="#2F6F9B"
    />,
    size
  );
}
