import { Children, cloneElement, isValidElement } from "react";
import { STOREFRONTS, type Lang } from "@/lib/affiliate";

const COPY = {
  en: {
    title: "What you'll need",
    disclosure:
      "As an Amazon Associate I earn from qualifying purchases. It costs you nothing extra.",
  },
  hr: {
    title: "Što vam je potrebno",
    disclosure:
      "Kao Amazon suradnik zarađujemo od kvalificiranih kupnji, bez dodatnog troška za vas.",
  },
} as const;

/**
 * Shoppable "what you'll need" box. Wraps a list of <Material> children, each of
 * which links out to the language's configured storefront (see
 * src/lib/affiliate.ts). The box shows the required affiliate disclosure.
 *
 * Use child components with string props — NOT an array prop:
 *   <Materials>
 *   <Material name="Pony beads" q="pony beads bulk" />
 *   <Material name="Pipe cleaners" href="https://..." />
 *   </Materials>
 *
 * (next-mdx-remote passes only string attributes through; object/array
 * expression props like `items={[…]}` are dropped, so we model each item as its
 * own element.) `lang` is injected by the MDX components factory.
 *
 * Optional tracking props, passed down to every <Material> child:
 *   - `group`: a key in GROUP_TAGS (src/lib/affiliate.ts). Picks that group's
 *     Associates tracking id and is the GA4 `source` (default "materials").
 *   - `placement`: where the box sits on the page ("supplies", "test", "end"),
 *     the GA4 `placement`, to compare boxes on the same page.
 */
export default function Materials({
  lang = "en",
  title,
  group,
  placement,
  children,
}: {
  lang?: Lang;
  title?: string;
  group?: string;
  placement?: string;
  children?: React.ReactNode;
}) {
  const t = COPY[lang];
  // Server component, so no context: hand the props to each child element.
  // A child's own group/placement wins; stray text nodes pass through.
  const items = Children.map(children, (child) =>
    isValidElement<{ group?: string; placement?: string }>(child)
      ? cloneElement(child, {
          group: child.props.group ?? group,
          placement: child.props.placement ?? placement,
        })
      : child,
  );

  return (
    <aside
      data-no-print
      className="not-prose my-8 rounded-2xl border border-amber-200/70 bg-amber-50/60 p-5 font-sans"
    >
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-amber-800">
        <span aria-hidden="true">🛒</span> {title ?? t.title}
      </p>
      <ul className="space-y-1.5">{items}</ul>
      {/* Only claim to be an Associate once that storefront's tag is set. */}
      {STOREFRONTS[lang].tag && (
        <p className="mt-3 text-[13px] leading-relaxed text-gray-600">{t.disclosure}</p>
      )}
    </aside>
  );
}
