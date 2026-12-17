import { siteConfig } from "@/config/site";
import { authors, authorSlug, type AuthorInfo } from "./authors";

/**
 * Shared schema.org entities: the brand (Organization) and its authors (Person).
 *
 * Every page that mentions the brand or an author uses these helpers, so Google
 * sees ONE organisation and ONE person per author across the whole site, tied
 * together by stable `@id`s, instead of a separate unnamed copy on each page.
 *
 * The `@id`s are language-neutral on purpose: Iva on an EN page and Iva on an
 * HR page are the same person. They are identifiers, not pages, so they never
 * need to resolve. The `url`s point at the real, language-specific pages.
 *
 * Kept free of `posts.ts` (fs) so client-adjacent server components such as
 * ToolPage can import it without pulling the content loader in.
 */

type Lang = "en" | "hr";

const BASE_URL = siteConfig.url;

export const ORGANIZATION_ID = `${BASE_URL}/#organization`;
const LOGO_ID = `${BASE_URL}/#logo`;

export const personId = (name: string) => `${BASE_URL}/#/person/${authorSlug(name)}`;

export const authorPageUrl = (name: string, lang: Lang) =>
  `${BASE_URL}/${lang}/author/${authorSlug(name)}`;

const ORG_DESCRIPTION: Record<Lang, string> = {
  en: siteConfig.description,
  hr: "Praktični STEM pokusi, vodiči za razvoj djeteta i savjeti iz psihologije za znatiželjnu djecu te njihove roditelje i odgojitelje.",
};

/**
 * Short reference for author / publisher / worksFor slots. Carries name + url
 * as well as the `@id`, because Google's Article parser reads `name`/`url`
 * straight off the slot.
 */
export function organizationRef() {
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: siteConfig.name,
    url: BASE_URL,
  };
}

export function personRef(author: AuthorInfo, lang: Lang) {
  return {
    "@type": "Person",
    "@id": personId(author.name),
    name: author.name,
    url: authorPageUrl(author.name, lang),
  };
}

/** The full brand entity: logo, social profiles and founders. */
export function organizationNode(lang: Lang) {
  // Skip placeholder URLs ("#") so we never ship dead sameAs links.
  const sameAs = (Object.values(siteConfig.social) as string[]).filter(
    (url) => url && url !== "#",
  );

  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: siteConfig.name,
    url: BASE_URL,
    // Stable public URL: app-router icons get hashed paths, so bare `/icon` 404s.
    logo: {
      "@type": "ImageObject",
      "@id": LOGO_ID,
      url: `${BASE_URL}/images/icon-512.png`,
      width: 512,
      height: 512,
      caption: siteConfig.name,
    },
    image: { "@id": LOGO_ID },
    description: ORG_DESCRIPTION[lang],
    ...(sameAs.length > 0 && { sameAs }),
    founder: Object.values(authors).map((a) => personRef(a, lang)),
  };
}

/** The full author entity: author-page URL, photo, role, bio. */
export function personNode(author: AuthorInfo, lang: Lang) {
  return {
    "@type": "Person",
    "@id": personId(author.name),
    name: author.name,
    url: authorPageUrl(author.name, lang),
    ...(author.avatar && { image: `${BASE_URL}${author.avatar}` }),
    jobTitle: lang === "hr" ? author.roleHr : author.role,
    description: lang === "hr" ? author.bioHr : author.bio,
    worksFor: organizationRef(),
    ...(author.sameAs && author.sameAs.length > 0 && { sameAs: author.sameAs }),
  };
}

/** Organisation + every author: for pages about the site as a whole. */
export function siteEntities(lang: Lang) {
  return [
    organizationNode(lang),
    ...Object.values(authors).map((a) => personNode(a, lang)),
  ];
}
