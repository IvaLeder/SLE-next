import {
  affiliateItemId,
  affiliateProductUrl,
  affiliateSearchUrl,
  type Lang,
} from "@/lib/affiliate";

/**
 * A single material inside a <Materials> box. Links to the language's storefront
 * — either a search built from `q` (falling back to `name`), or an explicit
 * full `href` (a specific product, an Amazon OneLink, or a non-Amazon shop).
 * A plain amazon.com product URL is tagged automatically (see
 * `affiliateProductUrl`), so `href` doesn't need a `?tag=`.
 * `rel="sponsored nofollow"` marks it as a paid link (Google's requirement).
 * Props are strings only, so they survive next-mdx-remote. `lang` is injected by
 * the MDX components factory; `group` and `placement` by the parent <Materials>.
 *
 * Every link reports a GA4 `affiliate_click` (via SiteInteractionAnalytics):
 * resource_id = item id from `name`, source = box group (or "materials"),
 * placement = the box's placement. The page comes from GA's page_location.
 */
export default function Material({
  lang = "en",
  name,
  q,
  href,
  group,
  placement,
}: {
  lang?: Lang;
  name: string;
  q?: string;
  href?: string;
  group?: string;
  placement?: string;
}) {
  if (!name) return null;
  return (
    <li className="flex items-baseline gap-2 text-[15px] text-gray-700">
      <span aria-hidden="true" className="text-amber-500">•</span>
      <a
        href={href ? affiliateProductUrl(lang, href, group) : affiliateSearchUrl(lang, q ?? name, group)}
        target="_blank"
        rel="sponsored nofollow noopener noreferrer"
        data-analytics-event="affiliate_click"
        data-analytics-lang={lang}
        data-analytics-source={group || "materials"}
        data-analytics-placement={placement}
        data-analytics-resource-id={affiliateItemId(name)}
        className="font-medium text-gray-800 underline decoration-amber-300 underline-offset-2 hover:text-amber-700"
      >
        {name}
      </a>
    </li>
  );
}
