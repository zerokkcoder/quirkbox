import { ImageResponse } from "next/og";
import { OGCard } from "@/components/shared/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <OGCard
      title="System Information"
      description="Check your system, graphics and display. Save a snapshot."
      footer="Private by design · no uploads"
      accent="#187A83"
    />,
    size
  );
}
