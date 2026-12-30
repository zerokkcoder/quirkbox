import { ImageResponse } from "next/og";
import { OGCard } from "@/components/shared/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <OGCard
      title="Website Carbon Calculator"
      description="Estimate page emissions and compare a lighter design."
      footer="Private by design · no uploads"
      accent="#187A83"
    />,
    size
  );
}
