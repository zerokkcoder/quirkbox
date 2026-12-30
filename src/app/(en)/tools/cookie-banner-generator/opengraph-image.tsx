import { ImageResponse } from "next/og";
import { OGCard } from "@/components/shared/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <OGCard
      title="Cookie Banner Generator"
      description="Build a multilingual cookie banner with a live preview."
      footer="Private by design · no uploads"
      accent="#6248d4"
    />,
    size
  );
}
