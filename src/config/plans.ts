export const trialLimit = 3;

export const plans = [
  { name: "Free", billing: "free", usd: 0, features: ["tools", "trial", "html", "sync"] },
  { name: "Pro", billing: "days30", usd: 19, features: ["libraryAccess", "own", "pack", "embed"] },
  { name: "Business", billing: "days365", usd: 49, features: ["library", "clients", "unlimited", "hosting"] },
] as const;
