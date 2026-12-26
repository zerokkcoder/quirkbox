type Glyph = { emoji: string; label: string; hexcode: string; tags?: string[] };
type Entry = Glyph & { group?: number; skins?: Glyph[] };
export type Choice = Glyph & { group: number; keywords: string; base: string };

function normalize(text: string) {
  return text.toLowerCase().replaceAll("\ufe0f", "").replaceAll("u+", "").trim();
}

export function catalog(local: Entry[], other: Entry[]) {
  const alternate = new Map(other.map(e => [e.hexcode, e]));
  const rows: Choice[] = [];
  const families = new Map<string, Choice[]>();
  for (const entry of local) {
    if (entry.group === undefined) continue;
    const translated = alternate.get(entry.hexcode);
    const family: Choice[] = [];
    for (const glyph of [entry, ...entry.skins ?? []]) {
      const peer = glyph === entry ? translated : translated?.skins?.find(s => s.hexcode === glyph.hexcode);
      const keywords = normalize([glyph.label, peer?.label, ...glyph.tags ?? [], ...peer?.tags ?? []].join(" "));
      const item = { emoji: glyph.emoji, label: glyph.label, hexcode: glyph.hexcode,
        group: entry.group, keywords, base: entry.emoji };
      rows.push(item);
      family.push(item);
    }
    families.set(entry.emoji, family);
  }
  return { rows, families };
}

export function matches(rows: Choice[], query: string, group: number) {
  const term = normalize(query);
  return rows.filter(item => {
    if (group !== -1 && item.group !== group) return false;
    if (!term) return item.emoji === item.base;
    if (normalize(item.emoji) === term || item.hexcode.toLowerCase() === term) return true;
    return item.keywords.includes(term);
  });
}
