import { ImageResponse } from "next/og";
import { OGCard } from "@/components/shared/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <OGCard
      title="Resume ATS Checker"
      description="See which job keywords your resume is missing — locally, never uploaded."
      footer="Private by design · no uploads"
      accent="#2F6F9B"
    />,
    size
  );
}
