import type { JsonLdBlock, MicrodataInfo, SchemaEntityView } from "./types.ts";

export type SchemaEntity = SchemaEntityView & { data: Record<string, unknown> };

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmpty(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (isRecord(value)) return Object.keys(value).length > 0;
  return value !== undefined && value !== null;
}

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function isHttpUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function urlOk(value: unknown): boolean {
  const items = asArray(value);
  if (!items.length) return false;
  return items.every((item) => {
    if (typeof item === "string") return isHttpUrl(item);
    if (isRecord(item)) return isHttpUrl(item.url) || isHttpUrl(item.contentUrl) || isHttpUrl(item["@id"]);
    return false;
  });
}

function namedEntityOk(value: unknown): boolean {
  const items = asArray(value);
  if (!items.length) return false;
  return items.every((item) => {
    if (typeof item === "string") return item.trim().length > 0;
    if (isRecord(item)) return nonEmpty(item.name);
    return false;
  });
}

function typeNames(value: unknown): string[] {
  return asArray(value).filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

const primaryType = (type: string) => type.replace(/^https?:\/\/schema\.org\//i, "");

const organizationTypes = new Set([
  "Organization",
  "Corporation",
  "OnlineBusiness",
  "LocalBusiness",
  "Restaurant",
  "Store",
  "ProfessionalService",
  "MedicalBusiness",
  "LegalService",
  "RealEstateAgent",
  "AutoRepair",
  "Dentist",
  "Physician",
  "Hotel",
  "SportsActivityLocation",
  "HomeAndConstructionBusiness",
  "Electrician",
  "Plumber",
  "GeneralContractor",
]);
const localBusinessTypes = new Set([...organizationTypes].filter((t) => t !== "Organization" && t !== "Corporation" && t !== "OnlineBusiness"));
const articleTypes = new Set(["Article", "BlogPosting", "NewsArticle", "TechArticle", "ScholarlyArticle", "Report"]);

function validateEntity(raw: Json): SchemaEntity {
  const types = typeNames(raw["@type"]);
  const type = primaryType(types[0] ?? "Thing");
  const fields = Object.keys(raw).filter((key) => !key.startsWith("@"));
  const missingCore: string[] = [];
  const missingRecommended: string[] = [];
  const issues: string[] = [];
  const need = (key: string, ok: boolean, list: string[]) => {
    if (!ok) list.push(key);
  };
  const requireHttp = (key: string, required: boolean) => {
    const value = raw[key];
    if (!nonEmpty(value)) {
      if (required) missingCore.push(key);
      else missingRecommended.push(key);
      return;
    }
    if (!urlOk(value)) issues.push(key);
  };

  if (organizationTypes.has(type)) {
    need("name", nonEmpty(raw.name), missingCore);
    requireHttp("url", true);
    if (!nonEmpty(raw.logo) && !nonEmpty(raw.image)) missingCore.push("logo");
    else {
      if (nonEmpty(raw.logo) && !urlOk(raw.logo)) issues.push("logo");
      if (nonEmpty(raw.image) && !urlOk(raw.image)) issues.push("image");
    }
    const sameAs = raw.sameAs;
    if (nonEmpty(sameAs)) {
      if (!asArray(sameAs).every((item) => isHttpUrl(item))) issues.push("sameAs");
    } else missingRecommended.push("sameAs");
    const hasContact = nonEmpty(raw.contactPoint) || nonEmpty(raw.telephone) || nonEmpty(raw.email);
    if (!hasContact) missingRecommended.push("contactPoint");
    if (localBusinessTypes.has(type)) {
      if (!nonEmpty(raw.address)) missingCore.push("address");
      if (!hasContact) missingCore.push("telephone");
      if (!nonEmpty(raw.openingHours) && !nonEmpty(raw.openingHoursSpecification)) missingRecommended.push("openingHours");
    } else if (!nonEmpty(raw.address)) missingRecommended.push("address");
  } else if (type === "WebSite") {
    need("name", nonEmpty(raw.name), missingCore);
    requireHttp("url", true);
    const action = raw.potentialAction;
    const actions = asArray(action).filter(isRecord);
    const entryPoints = actions.flatMap((a) => asArray(a.target)).filter(isRecord) as Json[];
    const validSearch = entryPoints.some((target) => nonEmpty(target.urlTemplate) || typeof target === "string");
    const rawTargets = actions.flatMap((a) => asArray(a.target)).filter((t) => typeof t === "string" && t.length > 0);
    if (action != null && !validSearch && !rawTargets.length) issues.push("potentialAction");
  } else if (articleTypes.has(type)) {
    need("headline", nonEmpty(raw.headline), missingCore);
    need("datePublished", nonEmpty(raw.datePublished), missingCore);
    need("author", namedEntityOk(raw.author), missingCore);
    if (!nonEmpty(raw.image)) missingCore.push("image");
    else if (!urlOk(raw.image)) issues.push("image");
    if (!nonEmpty(raw.dateModified)) missingRecommended.push("dateModified");
    need("publisher", namedEntityOk(raw.publisher), missingRecommended);
    if (!nonEmpty(raw.mainEntityOfPage) && !nonEmpty(raw.url)) missingRecommended.push("mainEntityOfPage");
  } else if (type === "FAQPage") {
    const questions = asArray(raw.mainEntity).filter(isRecord);
    if (!questions.length) missingCore.push("mainEntity");
    const bad = questions.filter((q) => {
      const answer = isRecord(q.acceptedAnswer) ? q.acceptedAnswer : null;
      return primaryType(typeNames(q["@type"])[0] ?? "") !== "Question" || !nonEmpty(q.name) || !nonEmpty(answer?.text);
    });
    if (bad.length) issues.push("mainEntity");
  } else if (type === "BreadcrumbList") {
    const items = asArray(raw.itemListElement).filter(isRecord);
    if (items.length < 2) missingCore.push("itemListElement");
    const bad = items.filter((item) => !nonEmpty(item.name) || !nonEmpty(item.item) || !nonEmpty(item.position));
    if (bad.length) issues.push("itemListElement");
  } else if (type === "Product") {
    need("name", nonEmpty(raw.name), missingCore);
    if (!nonEmpty(raw.image)) missingCore.push("image");
    else if (!urlOk(raw.image)) issues.push("image");
    if (!nonEmpty(raw.offers)) missingCore.push("offers");
    else {
      const offers = asArray(raw.offers).filter(isRecord);
      const badOffer = offers.some((offer) => {
        const price = nonEmpty(offer.price) || nonEmpty(offer.lowPrice) || nonEmpty(offer.priceSpecification);
        return !price || !nonEmpty(offer.priceCurrency);
      });
      if (!offers.length || badOffer) issues.push("offers");
    }
    if (!nonEmpty(raw.description)) missingRecommended.push("description");
    if (!nonEmpty(raw.brand)) missingRecommended.push("brand");
    if (!["sku", "gtin", "gtin8", "gtin12", "gtin13", "gtin14", "mpn"].some((key) => nonEmpty(raw[key]))) missingRecommended.push("sku");
  } else if (type === "HowTo") {
    need("name", nonEmpty(raw.name), missingCore);
    const steps = asArray(raw.step).filter(isRecord);
    if (!steps.length) missingCore.push("step");
    else if (steps.some((step) => !nonEmpty(step.text) && !nonEmpty(step.name))) issues.push("step");
  } else if (type === "VideoObject") {
    for (const key of ["name", "description", "thumbnailUrl", "uploadDate"]) need(key, nonEmpty(raw[key]), missingCore);
    if (nonEmpty(raw.thumbnailUrl) && !urlOk(raw.thumbnailUrl)) issues.push("thumbnailUrl");
  } else if (type === "AggregateRating") {
    need("ratingValue", nonEmpty(raw.ratingValue), missingCore);
    need("ratingCount", nonEmpty(raw.ratingCount) || nonEmpty(raw.reviewCount), missingCore);
  } else if (type === "Review") {
    need("author", namedEntityOk(raw.author), missingCore);
    need("reviewRating", nonEmpty(raw.reviewRating), missingCore);
  } else if (type === "Person") {
    need("name", nonEmpty(raw.name), missingCore);
  } else if (type === "Offer") {
    need("price", nonEmpty(raw.price) || nonEmpty(raw.lowPrice), missingCore);
    need("priceCurrency", nonEmpty(raw.priceCurrency), missingCore);
  }

  return {
    type,
    fields,
    missingCore: [...new Set(missingCore)],
    missingRecommended: [...new Set(missingRecommended)],
    issues: [...new Set(issues)],
    data: raw,
  };
}

function collectObjects(value: unknown, out: Json[], depth = 0): void {
  if (depth > 8) return;
  if (Array.isArray(value)) {
    for (const item of value) collectObjects(item, out, depth + 1);
    return;
  }
  if (!isRecord(value)) return;
  if (value["@type"]) out.push(value);
  if (value["@graph"]) collectObjects(value["@graph"], out, depth + 1);
  for (const [key, child] of Object.entries(value)) {
    if (key === "@graph" || key === "@context") continue;
    if (key === "mainEntity" || key === "itemListElement" || key === "offers" || key === "author" || key === "publisher" || key === "step" || key === "hasPart" || key === "aggregateRating" || key === "review") {
      collectObjects(child, out, depth + 1);
    }
  }
}

export function extractSchema(blocks: JsonLdBlock[], microdata: MicrodataInfo) {
  const entities: SchemaEntity[] = [];
  const parsedBlocks: { valid: boolean; error?: string; raw: string; types: string[] }[] = [];

  for (const block of blocks) {
    const types: string[] = [];
    if (block.valid) {
      const found: Json[] = [];
      collectObjects(block.value, found);
      for (const raw of found) {
        const entity = validateEntity(raw);
        entities.push(entity);
        types.push(entity.type);
      }
    }
    parsedBlocks.push({
      valid: block.valid,
      error: block.error,
      raw: block.raw,
      types: [...new Set(types)],
    });
  }

  const types = [...new Set(entities.map((e) => e.type))];
  const views: SchemaEntityView[] = entities.map(({ type, fields, missingCore, missingRecommended, issues }) => ({
    type,
    fields,
    missingCore,
    missingRecommended,
    issues,
  }));

  return {
    blocks: parsedBlocks,
    types: [...new Set([...types, ...microdata.types])],
    entities: views,
    microdataTypes: microdata.types,
    rawEntities: entities,
  };
}

export function entityOfType(entities: SchemaEntity[], types: string[]): SchemaEntity[] {
  const wanted = new Set(types);
  return entities.filter((entity) => wanted.has(entity.type));
}

export const schemaTypeSets = { organizationTypes, localBusinessTypes, articleTypes };
