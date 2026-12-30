import { ImageResponse } from "next/og";
import { OGCard } from "@/components/shared/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <OGCard
      title="Unit Converter"
      description="Length, weight, temperature, data and more — instant, in your browser."
      footer="Private by design · no uploads"
      accent="#2F6F9B"
    />,
    size
  );
}
