export const trialLimit = 3;

export const plans = [
  { name: "Free", billing: "free", usd: 0, features: ["tools", "trial", "html", "sync"] },
  { name: "Pro", billing: "monthly", usd: 19, features: ["libraryAccess", "own", "pack", "embed"] },
  { name: "Business", billing: "annual", usd: 49, features: ["library", "clients", "renew", "hosting"] },
] as const;
