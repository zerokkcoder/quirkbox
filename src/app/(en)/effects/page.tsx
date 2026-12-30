import { EffectsPage, effectsMetadata } from "@/features/effects/pages";

export const metadata = effectsMetadata("en");

export default function Page() {
  return <EffectsPage locale="en" />;
}
