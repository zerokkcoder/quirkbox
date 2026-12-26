import type { CSSProperties, ReactNode } from "react";
import harbor from "@/app/harbor.svg";

const background = {
  "--harbor": `url("${harbor.src}")`,
  // Turbopack strips SVG fragments from CSS url() imports.
  "--harbor-still": `url("${harbor.src}#still")`,
} as CSSProperties;

export function Harbor({ children, className }: { children: ReactNode; className: string }) {
  return <header className={`harbor rounded-3xl border border-primary/10 ${className}`} style={background}>{children}</header>;
}
