export const trialLimit = 3;

export const plans = [
  { name: "Free", billing: "free", features: ["tools", "trial", "html", "sync"] },
  { name: "Pro", billing: "once", features: ["download", "own", "pack", "offline"] },
  { name: "Business", billing: "annual", features: ["library", "clients", "renew", "hosting"] },
] as const;
