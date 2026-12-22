import { readFileSync } from "node:fs";
import { join } from "node:path";
import { imageSize } from "image-size";
import YouTube from "./LazyYouTube";
import { Callout } from "./Callout";
import ActivityInfo from "./ActivityInfo";
import Steps, { Step } from "./Steps";
import Prediction, { PredictionOption, PredictionResult } from "./Prediction";
import KeyTakeaways from "./KeyTakeaways";
import FAQ, { Question } from "./FAQ";
import Timer from "./Timer";
import BeforeAfter from "./BeforeAfter";
import Printable from "./Printable";
import MilestoneChecklist, { Milestone } from "./MilestoneChecklist";
import Term from "./Term";
import NextImage, { type ImageProps } from "next/image";
import Lightbox from "./Lightbox";
import Figure from "./Figure";
import FigureGrid from "./FigureGrid";
import FigurePair from "./FigurePair";
import ArticleImage from "./ArticleImage";
import { getImage } from "@/lib/assets";
import Materials from "./Materials";
import Material from "./Material";
import AdSlot from "../AdSlot";
import { AD_SLOTS } from "@/lib/ads";
import {
  NameInBinary,
  CaesarCipher,
  TowerOfHanoi,
  FractionVisualizer,
  MultiplicationVisualizer,
  FindBirthdayInPi,
  MorseCode,
  ClockTool,
  PatternMaker,
  ColorMixer,
  NumberSystems,
  WeightOnPlanets,
  MoonPhase,
  PrimeExplorer,
  GuessMyNumber,
  TrussTester,
  SnowflakeMaker,
} from "../tools/LazyToolUi";
import { SubscribeButton } from "../SubscribeButton";
import ToolEmbedAnalytics from "../tools/ToolEmbedAnalytics";

// Markdown ![alt](src) and <Image src=…/> in MDX both flow through here.
// Routed to <Lightbox> so any inline content image is tap-to-zoom.
// rehype-slug already assigns IDs to h1/h2/h3 so we don't override headings.
type MdxImgProps = {
  src?: string;
  alt?: string;
  width?: number | string;
  height?: number | string;
};

// Build-time cache so the same image isn't read off disk twice.
const dimsCache = new Map<string, { width: number; height: number } | null>();

/**
 * Read a local image's real pixel dimensions from disk (build-time only).
 * Markdown `![](src)` can't carry width/height, which forced Lightbox into a
 * 16:9 `object-cover` crop. Reading the true size here lets every inline image
 * render at its natural aspect ratio — uncropped, and still zero-CLS because
 * next/image reserves space from the dimensions. Returns null for remote URLs
 * or anything we can't measure (falls back to the old 16:9 box).
 */
function localImageDimensions(src: string): { width: number; height: number } | null {
  if (!src.startsWith("/")) return null;
  if (dimsCache.has(src)) return dimsCache.get(src)!;

  let result: { width: number; height: number } | null = null;
  try {
    const { width, height } = imageSize(readFileSync(join(process.cwd(), "public", src)));
    if (width && height) result = { width, height };
  } catch {
    result = null;
  }
  dimsCache.set(src, result);
  return result;
}

function MdxImg({ src, alt = "", width, height, lang }: MdxImgProps & { lang: Lang }) {
  if (!src) return null;

  // Manifest first: the image pipeline (npm run images) supplies dimensions,
  // responsive variants and the blur placeholder in one lookup.
  const image = getImage(src);

  let w = width ? Number(width) : undefined;
  let h = height ? Number(height) : undefined;

  // Fallback for images the manifest doesn't know: read dimensions off disk
  // so they still render uncropped at their natural ratio.
  if (!image && (!w || !h)) {
    const dims = localImageDimensions(src);
    if (dims) {
      w = dims.width;
      h = dims.height;
    }
  }

  return <Lightbox src={src} alt={alt} image={image} width={w} height={h} lang={lang} />;
}

// `a` in MDX → secure external links. Same-origin links pass through unchanged.
// Heuristic: anything starting with http(s):// is treated as external.
function MdxLink({
  href,
  children,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  const isExternal = typeof href === "string" && /^https?:\/\//i.test(href);
  if (!isExternal) {
    return <a href={href} {...rest}>{children}</a>;
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  );
}

type Lang = "en" | "hr";

// Components with user-facing labels (Lightbox zoom, YouTube play, Subscribe)
// need the article's language for their aria-labels — MDX content can't carry
// it, so the page binds it once here via PostBody.
export function mdxComponents(lang: Lang = "en") {
  return {
    a: MdxLink,
    img: (props: MdxImgProps) => <MdxImg {...props} lang={lang} />,
    Image: (props: ImageProps) => <NextImage {...props} className="my-6 rounded-md" />,
    Figure: (props: React.ComponentProps<typeof Figure>) => (
      <Figure lang={lang} {...props} />
    ),
    FigureGrid,
    FigurePair,
    ArticleImage: (props: React.ComponentProps<typeof ArticleImage>) => (
      <ArticleImage lang={lang} {...props} />
    ),
    Materials: (props: React.ComponentProps<typeof Materials>) => (
      <Materials lang={lang} {...props} />
    ),
    Material: (props: React.ComponentProps<typeof Material>) => (
      <Material lang={lang} {...props} />
    ),
    NameInBinary: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="name-in-binary">
        <NameInBinary lang={lang} />
      </ToolEmbedAnalytics>
    ),
    CaesarCipher: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="caesar-cipher">
        <CaesarCipher lang={lang} />
      </ToolEmbedAnalytics>
    ),
    TowerOfHanoi: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="tower-of-hanoi">
        <TowerOfHanoi lang={lang} />
      </ToolEmbedAnalytics>
    ),
    FractionVisualizer: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="fraction-visualizer">
        <FractionVisualizer lang={lang} />
      </ToolEmbedAnalytics>
    ),
    MultiplicationVisualizer: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="multiplication-visualizer">
        <MultiplicationVisualizer lang={lang} />
      </ToolEmbedAnalytics>
    ),
    FindBirthdayInPi: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="find-birthday-in-pi">
        <FindBirthdayInPi lang={lang} />
      </ToolEmbedAnalytics>
    ),
    MorseCode: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="morse-code">
        <MorseCode lang={lang} />
      </ToolEmbedAnalytics>
    ),
    ClockTool: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="clock">
        <ClockTool lang={lang} />
      </ToolEmbedAnalytics>
    ),
    PatternMaker: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="pattern-maker">
        <PatternMaker lang={lang} />
      </ToolEmbedAnalytics>
    ),
    ColorMixer: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="color-mixer">
        <ColorMixer lang={lang} />
      </ToolEmbedAnalytics>
    ),
    NumberSystems: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="number-systems">
        <NumberSystems lang={lang} />
      </ToolEmbedAnalytics>
    ),
    WeightOnPlanets: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="weight-on-planets">
        <WeightOnPlanets lang={lang} />
      </ToolEmbedAnalytics>
    ),
    MoonPhase: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="moon-phase">
        <MoonPhase lang={lang} />
      </ToolEmbedAnalytics>
    ),
    SnowflakeMaker: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="snowflake-maker">
        <SnowflakeMaker lang={lang} />
      </ToolEmbedAnalytics>
    ),
    PrimeExplorer: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="prime-explorer">
        <PrimeExplorer lang={lang} />
      </ToolEmbedAnalytics>
    ),
    GuessMyNumber: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="guess-my-number">
        <GuessMyNumber lang={lang} />
      </ToolEmbedAnalytics>
    ),
    TrussTester: () => (
      <ToolEmbedAnalytics lang={lang} toolKey="truss-tester">
        <TrussTester lang={lang} />
      </ToolEmbedAnalytics>
    ),
    Subscribe: (props: React.ComponentProps<typeof SubscribeButton>) => (
      <SubscribeButton lang={lang} {...props} />
    ),
    YouTube: (props: React.ComponentProps<typeof YouTube>) => (
      <YouTube lang={lang} {...props} />
    ),
    Callout: (props: React.ComponentProps<typeof Callout>) => (
      <Callout lang={lang} {...props} />
    ),
    ActivityInfo: (props: React.ComponentProps<typeof ActivityInfo>) => (
      <ActivityInfo lang={lang} {...props} />
    ),
    Steps: (props: React.ComponentProps<typeof Steps>) => (
      <Steps lang={lang} {...props} />
    ),
    Step,
    Prediction: (props: React.ComponentProps<typeof Prediction>) => (
      <Prediction lang={lang} {...props} />
    ),
    PredictionOption,
    PredictionResult,
    KeyTakeaways: (props: React.ComponentProps<typeof KeyTakeaways>) => (
      <KeyTakeaways lang={lang} {...props} />
    ),
    FAQ,
    Question,
    Timer: (props: React.ComponentProps<typeof Timer>) => (
      <Timer lang={lang} {...props} />
    ),
    // Aspect ratio comes from the before image's real dimensions (manifest
    // first, disk read as fallback) so the slider box never jumps. An
    // explicit `ratio` prop still wins via the spread.
    BeforeAfter: (props: React.ComponentProps<typeof BeforeAfter>) => {
      const entry = props.before ? getImage(props.before) : null;
      const dims = entry ?? (props.before ? localImageDimensions(props.before) : null);
      return (
        <BeforeAfter
          lang={lang}
          ratio={dims ? dims.width / dims.height : undefined}
          {...props}
        />
      );
    },
    Printable: (props: React.ComponentProps<typeof Printable>) => (
      <Printable lang={lang} source="article" {...props} />
    ),
    MilestoneChecklist: (
      props: React.ComponentProps<typeof MilestoneChecklist>
    ) => <MilestoneChecklist lang={lang} {...props} />,
    Milestone,
    Term,
    // Hand-placed in-article ad for long posts: drop `<Ad />` between two
    // sections. Note the automatic in-body ads (splitContentForAds) still
    // apply — remember total density when adding these.
    Ad: () => <AdSlot slot={AD_SLOTS.inArticle} lang={lang} />,
  };
}
