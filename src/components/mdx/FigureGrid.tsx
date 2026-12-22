/**
 * A small gallery of captioned images: 2 columns on phones, 4 from the `sm`
 * breakpoint up. For short sets that belong together (the eight Moon phases,
 * stages of growth...). Children are ordinary <Figure>s, so each keeps its own
 * alt, caption and tap-to-zoom:
 *
 *   <FigureGrid>
 *   <Figure src="/images/posts/a.jpg" alt="…">**New Moon**</Figure>
 *   <Figure src="/images/posts/b.jpg" alt="…">**Waxing crescent**</Figure>
 *   </FigureGrid>
 *
 * Use images with the same ratio, in multiples of 4 so no row ends short.
 * Each one shows at about 170px wide on desktop, so 400px sources are enough.
 */
export default function FigureGrid({ children }: { children?: React.ReactNode }) {
  return (
    <div className="my-8 grid grid-cols-2 items-start gap-3 sm:grid-cols-4 [&_figure]:m-0 [&_picture]:m-0 [&_figcaption]:mt-2 [&_figcaption]:text-center">
      {children}
    </div>
  );
}
