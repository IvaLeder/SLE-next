/**
 * Affiliate-link configuration for the <Materials> MDX component.
 *
 * Amazon Associates is PER-REGION — each storefront (.com, .de, .sg, …) is a
 * separate program with its own tracking tag — so we keep one storefront + tag
 * per language:
 *   - en: the USA is the largest English-speaking audience → amazon.com.
 *         (Singapore shows up in analytics but is probably bot traffic.)
 *         For true multi-country geo-routing, set up Amazon OneLink and pass a
 *         full OneLink URL per item via `href` instead of a search `q`.
 *   - hr: Croatians order from Germany → amazon.de.
 *
 * `tag` is your Associates tracking id. Leave it "" and the links still work
 * (plain search links, just un-attributed) — fill it in to start earning.
 * Tags are public (they ride in every affiliate URL), so editing them here is
 * fine; nothing secret. Swap `host`/`label` freely as your audience shifts.
 */
export type Lang = "en" | "hr";

export interface Storefront {
  /** Amazon domain, no protocol (e.g. "www.amazon.com"). */
  host: string;
  /** Associates tracking id (e.g. "stemlittle-20"). "" = not yet configured. */
  tag: string;
  /** Short label shown for the store (e.g. "Amazon", "Amazon.de"). */
  label: string;
}

export const STOREFRONTS: Record<Lang, Storefront> = {
  en: { host: "www.amazon.com", tag: "explorers0b3-20", label: "Amazon" },
  hr: { host: "www.amazon.de", tag: "", label: "Amazon.de" },
};

/**
 * True once any storefront has a tag, i.e. the site is an Amazon Associate.
 * Gates every "As an Amazon Associate…" claim (Materials box, Advent shopping
 * list, privacy pages) so nothing claims membership before signup.
 */
export const IS_AMAZON_ASSOCIATE = Object.values(STOREFRONTS).some((s) => s.tag !== "");

/**
 * Extra Associates tracking ids, one per page group, so Amazon's reports split
 * clicks AND orders by group (GA4's `affiliate_click` event sees clicks only).
 * A `<Materials group="origami">` box tags its links with `GROUP_TAGS[lang].origami`.
 *
 * Create each id in Associates Central FIRST (Account → Manage tracking IDs),
 * then paste it here. "" falls back to the storefront's main tag, so a box can
 * name its group before the id exists. Never type an id that isn't on the
 * account: Amazon credits nothing to an unknown id.
 */
export const GROUP_TAGS: Record<Lang, Record<string, string>> = {
  en: {
    // The six origami posts' boxes (created 2026-12-21).
    origami: "sleorigami-20",
    // "Doing this for a science fair?" boxes on experiment posts (Jan-Mar US fair season, created 2026-12-21).
    "science-fair": "slesciencefair-20",
  },
  hr: {},
};

/** The tracking id for a link: the group's own id if set, else the main tag. */
export function affiliateTag(lang: Lang, group?: string): string {
  return (group && GROUP_TAGS[lang][group]) || STOREFRONTS[lang].tag;
}

/** Build an Amazon search-result affiliate link for a generic material. */
export function affiliateSearchUrl(lang: Lang, query: string, group?: string): string {
  const { host } = STOREFRONTS[lang];
  const tag = affiliateTag(lang, group);
  const u = new URL(`https://${host}/s`);
  u.searchParams.set("k", query);
  if (tag) u.searchParams.set("tag", tag);
  return u.toString();
}

/**
 * Tag an explicit product URL. A link on the language's own storefront (e.g. a
 * plain `https://www.amazon.com/dp/B0…` copied from the address bar, or a
 * SiteStripe link) gets the group's tracking id, replacing any tag it carries.
 * Anything else (amzn.to short links, OneLink, other shops) passes through.
 */
export function affiliateProductUrl(lang: Lang, href: string, group?: string): string {
  const tag = affiliateTag(lang, group);
  if (!tag) return href;
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return href;
  }
  const store = STOREFRONTS[lang].host.replace(/^www\./, "");
  if (u.hostname.replace(/^www\./, "") !== store) return href;
  u.searchParams.set("tag", tag);
  return u.toString();
}

/**
 * Low-cardinality id for an item in analytics ("Square origami paper (for the
 * sailboat)" → "square-origami-paper"). A parenthetical note is dropped so the
 * same item merges across pages; GA's page_location tells the pages apart.
 * Matches the SAFE_VALUE rule in site-analytics.ts.
 */
export function affiliateItemId(name: string): string {
  return name
    .replace(/\([^)]*\)/g, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
