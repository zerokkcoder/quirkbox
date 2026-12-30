import { effects } from "@/features/effects/catalog";
export { EffectDetail as default, detailMetadata as generateMetadata } from "@/features/effects/pages";

export const instant = false;

export function generateStaticParams() {
  return effects.map(({ slug }) => ({ locale: "zh", slug }));
}
