#!/usr/bin/env node
/**
 * Build the bilingual diagrams for the Moon-phases articles.
 *
 * Usage: node scripts/build-moon-phases-diagrams.mjs
 *
 * Editable SVG sources are written to asset/ and 1500x1000 PNGs to
 * public/images/posts/, matching the site's hand-authored diagram workflow.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "asset");
const OUT = path.join(ROOT, "public/images/posts");

const W = 1500;
const H = 1000;
const FONT = "Helvetica, Arial, sans-serif";
const INK = "#2c2940";
const MUTE = "#6b6880";
const NIGHT = "#141330";
const NIGHT_2 = "#24224f";
const STAR = "#f8f5ff";
const BRAND = "#4f46e5";
const SUN = "#f5a623";
const SUN_LIGHT = "#ffe7a0";
const MOON_LIGHT = "#f4e5b7";
const MOON_DARK = "#252743";
const EARTH = "#3e7bc4";
const SHADOW = "#77758f";

const copy = {
  en: {
    orbitTitle: "How one half-lit Moon becomes eight phases",
    orbitSub: "The upper view shows the orbit; the lower row shows what an observer on Earth sees.",
    sun: "SUN",
    earth: "EARTH",
    sunlight: "SUNLIGHT",
    orbit: "Moon's orbit",
    earthView: "VIEW FROM EARTH",
    order: "PHASE ORDER",
    orientation: "Disk orientation shown for a common Northern Hemisphere view; the angle varies by location.",
    notScale: "Sizes and distances are not to scale.",
    phases: [
      ["New", "Moon"],
      ["Waxing", "crescent"],
      ["First", "quarter"],
      ["Waxing", "gibbous"],
      ["Full", "Moon"],
      ["Waning", "gibbous"],
      ["Last", "quarter"],
      ["Waning", "crescent"],
    ],
    eclipseTitle: "Why a full Moon is not always a lunar eclipse",
    eclipseSub: "Earth's shadow matters only when the Sun, Earth and full Moon line up precisely.",
    ordinary: "MOST FULL MOONS",
    eclipse: "LUNAR ECLIPSE",
    misses: "The Moon passes above or below Earth's shadow",
    aligned: "The full Moon passes through Earth's shadow",
    tilted: "Moon's orbit is tilted by about 5°",
    precise: "Precise alignment near an orbital crossing point",
    fullMoon: "FULL MOON",
    earthShadow: "EARTH'S SHADOW",
    tiltNote: "Tilt is exaggerated so it is visible. Sizes and distances are not to scale.",
  },
  hr: {
    orbitTitle: "Kako jedan napola osvijetljen Mjesec stvara osam mijena",
    orbitSub: "Gornji prikaz pokazuje putanju, a donji ono što promatrač vidi sa Zemlje.",
    sun: "SUNCE",
    earth: "ZEMLJA",
    sunlight: "SUNČEVA SVJETLOST",
    orbit: "Mjesečeva putanja",
    earthView: "POGLED SA ZEMLJE",
    order: "REDOSLIJED MIJENA",
    orientation: "Ploče su zakrenute kao pri čestom pogledu sa sjeverne polutke; kut ovisi o mjestu.",
    notScale: "Veličine i udaljenosti nisu u mjerilu.",
    phases: [
      ["Mlađak"],
      ["Rastući", "polumjesec"],
      ["Prva", "četvrt"],
      ["Rastući", "izbočeni"],
      ["Puni Mjesec", "(uštap)"],
      ["Opadajući", "izbočeni"],
      ["Posljednja", "četvrt"],
      ["Opadajući", "polumjesec"],
    ],
    eclipseTitle: "Zašto nije svaki uštap pomrčina Mjeseca",
    eclipseSub: "Zemljina sjena važna je samo kad su Sunce, Zemlja i puni Mjesec precizno poravnati.",
    ordinary: "VEĆINA UŠTAPA",
    eclipse: "POMRČINA MJESECA",
    misses: "Mjesec prolazi iznad ili ispod Zemljine sjene",
    aligned: "Puni Mjesec prolazi kroz Zemljinu sjenu",
    tilted: "Mjesečeva je putanja nagnuta oko 5°",
    precise: "Precizno poravnanje blizu presjecišta putanja",
    fullMoon: "PUNI MJESEC",
    earthShadow: "ZEMLJINA SJENA",
    tiltNote: "Nagib je preuveličan kako bi se vidio. Veličine i udaljenosti nisu u mjerilu.",
  },
};

const esc = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

function textLines(x, y, values, options = {}) {
  const {
    size = 22,
    fill = MUTE,
    weight = 400,
    anchor = "start",
    lineHeight = Math.round(size * 1.2),
  } = options;
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${values
    .map((line, index) =>
      `<tspan x="${x}" dy="${index === 0 ? 0 : lineHeight}">${esc(line)}</tspan>`,
    )
    .join("")}</text>`;
}

function stars() {
  const points = [
    [95, 210, 3], [182, 298, 2], [286, 194, 2], [390, 278, 3],
    [535, 205, 2], [690, 298, 2], [845, 202, 3], [1000, 275, 2],
    [1140, 196, 2], [1282, 285, 3], [1390, 215, 2], [250, 570, 2],
    [1245, 555, 2], [1365, 620, 2],
  ];
  return points
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${STAR}" opacity="0.72"/>`)
    .join("");
}

/** A disk with the lit fraction on the right while waxing; mirrored when waning. */
function phaseDisk(cx, cy, r, fraction, waxing = true) {
  let lit = "";
  if (fraction >= 0.999) {
    lit = `<circle cx="0" cy="0" r="${r}" fill="${MOON_LIGHT}"/>`;
  } else if (fraction > 0.001) {
    const terminator = r * (1 - 2 * fraction);
    const control = (4 * terminator) / 3;
    lit = `<path d="M 0 ${-r} A ${r} ${r} 0 0 1 0 ${r} C ${control.toFixed(2)} ${r} ${control.toFixed(2)} ${-r} 0 ${-r} Z" fill="${MOON_LIGHT}"/>`;
  }
  const transform = waxing ? `translate(${cx} ${cy})` : `translate(${cx} ${cy}) scale(-1 1)`;
  return `<g transform="${transform}">
    <circle cx="0" cy="0" r="${r}" fill="${MOON_DARK}"/>
    ${lit}
    <circle cx="0" cy="0" r="${r}" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.9"/>
  </g>`;
}

function halfLitMoon(cx, cy, r, number) {
  return `<g transform="translate(${cx} ${cy})">
    <circle r="${r}" fill="${MOON_DARK}"/>
    <path d="M 0 ${-r} A ${r} ${r} 0 0 0 0 ${r} L 0 ${-r} Z" fill="${MOON_LIGHT}"/>
    <circle r="${r}" fill="none" stroke="#ffffff" stroke-width="2.5"/>
    <circle cx="${r + 16}" cy="${-r - 9}" r="15" fill="${BRAND}" stroke="#ffffff" stroke-width="2"/>
    ${textLines(r + 16, -r - 3, [String(number)], { size: 16, weight: 700, fill: "#ffffff", anchor: "middle" })}
  </g>`;
}

function orbitDiagram(t) {
  const orbitCx = 825;
  const orbitCy = 420;
  const orbitRx = 315;
  const orbitRy = 205;
  const moons = Array.from({ length: 8 }, (_, index) => {
    const angle = Math.PI - index * (Math.PI / 4);
    const x = orbitCx + orbitRx * Math.cos(angle);
    const y = orbitCy + orbitRy * Math.sin(angle);
    return halfLitMoon(x.toFixed(1), y.toFixed(1), 27, index + 1);
  }).join("");

  const fractions = [0, 0.18, 0.5, 0.82, 1, 0.82, 0.5, 0.18];
  const rowStart = 142;
  const rowStep = 174;
  const phaseRow = t.phases
    .map((label, index) => {
      const x = rowStart + rowStep * index;
      const waxing = index <= 4;
      return `${phaseDisk(x, 758, 36, fractions[index], waxing)}
        <circle cx="${x}" cy="706" r="15" fill="${BRAND}"/>
        ${textLines(x, 712, [String(index + 1)], { size: 16, weight: 700, fill: "#ffffff", anchor: "middle" })}
        ${textLines(x, 821, label, { size: 18, weight: 700, fill: "#ffffff", anchor: "middle", lineHeight: 22 })}`;
    })
    .join("");

  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="sunGlow" cx="38%" cy="35%">
      <stop offset="0%" stop-color="#fff4c7"/>
      <stop offset="58%" stop-color="${SUN_LIGHT}"/>
      <stop offset="100%" stop-color="${SUN}"/>
    </radialGradient>
    <radialGradient id="earthGlow" cx="35%" cy="30%">
      <stop offset="0%" stop-color="#b7e2ff"/>
      <stop offset="100%" stop-color="${EARTH}"/>
    </radialGradient>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 Z" fill="${SUN_LIGHT}"/>
    </marker>
    <marker id="orbitArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 Z" fill="#aaa6d6"/>
    </marker>
  </defs>
  <rect width="${W}" height="${H}" fill="#ffffff"/>
  ${textLines(60, 68, [t.orbitTitle], { size: 39, weight: 700, fill: INK })}
  ${textLines(60, 111, [t.orbitSub], { size: 22, fill: MUTE })}
  <rect x="60" y="145" width="1380" height="770" rx="28" fill="${NIGHT}"/>
  ${stars()}

  <circle cx="170" cy="420" r="112" fill="url(#sunGlow)"/>
  ${textLines(170, 428, [t.sun], { size: 26, weight: 800, fill: "#5b3500", anchor: "middle" })}
  <g stroke="${SUN_LIGHT}" stroke-width="4" opacity="0.7" marker-end="url(#arrow)">
    <line x1="292" y1="345" x2="420" y2="345"/>
    <line x1="292" y1="420" x2="420" y2="420"/>
    <line x1="292" y1="495" x2="420" y2="495"/>
  </g>
  ${textLines(355, 323, [t.sunlight], { size: 16, weight: 700, fill: SUN_LIGHT, anchor: "middle" })}

  <ellipse cx="${orbitCx}" cy="${orbitCy}" rx="${orbitRx}" ry="${orbitRy}" fill="none" stroke="#aaa6d6" stroke-width="3" stroke-dasharray="9 10" opacity="0.8"/>
  ${textLines(825, 568, [t.orbit], { size: 18, weight: 700, fill: "#cbc8ed", anchor: "middle" })}
  ${moons}

  <circle cx="${orbitCx}" cy="${orbitCy}" r="58" fill="url(#earthGlow)" stroke="#ffffff" stroke-width="3"/>
  <path d="M 790 397 Q 815 378 842 395 Q 829 411 850 425 Q 822 430 810 450 Q 788 438 790 397 Z" fill="#70b985" opacity="0.9"/>
  ${textLines(orbitCx, orbitCy + 87, [t.earth], { size: 20, weight: 800, fill: "#ffffff", anchor: "middle" })}

  <line x1="90" y1="648" x2="1410" y2="648" stroke="#3b3967" stroke-width="2"/>
  ${textLines(90, 682, [t.order], { size: 16, weight: 800, fill: "#aaa6d6" })}
  ${textLines(1410, 682, [t.earthView], { size: 16, weight: 800, fill: "#aaa6d6", anchor: "end" })}
  ${phaseRow}
  ${textLines(90, 878, [t.orientation], { size: 16, fill: "#cbc8ed" })}
  ${textLines(1410, 900, [t.notScale], { size: 15, fill: "#9894bd", anchor: "end" })}
  </svg>`;
}

function sunEarthMoonGroup({ x, moonY, eclipsed, t }) {
  const sunX = x + 100;
  const earthX = x + 365;
  const moonX = x + 585;
  const axisY = 495;
  return `<g>
    <circle cx="${sunX}" cy="${axisY}" r="78" fill="url(#sunGlow)"/>
    ${textLines(sunX, axisY + 7, [t.sun], { size: 21, weight: 800, fill: "#5b3500", anchor: "middle" })}
    <g stroke="${SUN_LIGHT}" stroke-width="3" opacity="0.58" marker-end="url(#lightArrow)">
      <line x1="${sunX + 88}" y1="${axisY - 70}" x2="${earthX - 58}" y2="${axisY - 70}"/>
      <line x1="${sunX + 88}" y1="${axisY}" x2="${earthX - 58}" y2="${axisY}"/>
      <line x1="${sunX + 88}" y1="${axisY + 70}" x2="${earthX - 58}" y2="${axisY + 70}"/>
    </g>
    <path d="M ${earthX + 44} ${axisY - 48} L ${x + 660} ${axisY - 15} L ${x + 660} ${axisY + 15} L ${earthX + 44} ${axisY + 48} Z" fill="${SHADOW}" opacity="0.48"/>
    ${textLines(x + 550, axisY + 88, [t.earthShadow], { size: 15, weight: 700, fill: "#bdb9d7", anchor: "middle" })}
    <circle cx="${earthX}" cy="${axisY}" r="48" fill="url(#earthGlow)" stroke="#ffffff" stroke-width="3"/>
    ${textLines(earthX, axisY + 76, [t.earth], { size: 17, weight: 800, fill: "#ffffff", anchor: "middle" })}
    <circle cx="${moonX}" cy="${moonY}" r="36" fill="${eclipsed ? "#b56c52" : MOON_LIGHT}" stroke="#ffffff" stroke-width="3"/>
    ${eclipsed ? `<path d="M ${moonX - 15} ${moonY - 28} A 36 36 0 0 0 ${moonX - 15} ${moonY + 28}" fill="none" stroke="#74465a" stroke-width="14" opacity="0.65"/>` : ""}
    ${textLines(moonX, moonY - 55, [t.fullMoon], { size: 15, weight: 800, fill: "#ffffff", anchor: "middle" })}
  </g>`;
}

function eclipseDiagram(t) {
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="sunGlow" cx="38%" cy="35%">
      <stop offset="0%" stop-color="#fff4c7"/>
      <stop offset="58%" stop-color="${SUN_LIGHT}"/>
      <stop offset="100%" stop-color="${SUN}"/>
    </radialGradient>
    <radialGradient id="earthGlow" cx="35%" cy="30%">
      <stop offset="0%" stop-color="#b7e2ff"/>
      <stop offset="100%" stop-color="${EARTH}"/>
    </radialGradient>
    <marker id="lightArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 Z" fill="${SUN_LIGHT}"/>
    </marker>
  </defs>
  <rect width="${W}" height="${H}" fill="#ffffff"/>
  ${textLines(60, 68, [t.eclipseTitle], { size: 39, weight: 700, fill: INK })}
  ${textLines(60, 111, [t.eclipseSub], { size: 22, fill: MUTE })}

  <rect x="60" y="160" width="660" height="730" rx="28" fill="${NIGHT}"/>
  <rect x="780" y="160" width="660" height="730" rx="28" fill="${NIGHT}"/>
  ${textLines(390, 215, [t.ordinary], { size: 22, weight: 800, fill: "#aaa6d6", anchor: "middle" })}
  ${textLines(1110, 215, [t.eclipse], { size: 22, weight: 800, fill: "#f3b199", anchor: "middle" })}
  ${textLines(390, 259, [t.misses], { size: 23, weight: 700, fill: "#ffffff", anchor: "middle" })}
  ${textLines(1110, 259, [t.aligned], { size: 23, weight: 700, fill: "#ffffff", anchor: "middle" })}

  ${sunEarthMoonGroup({ x: 65, moonY: 355, eclipsed: false, t })}
  <line x1="430" y1="495" x2="650" y2="355" stroke="#aaa6d6" stroke-width="4" stroke-dasharray="9 8"/>
  <path d="M 532 431 A 116 116 0 0 1 585 397" fill="none" stroke="#f3b199" stroke-width="3"/>
  ${textLines(390, 718, [t.tilted], { size: 20, weight: 700, fill: "#f3b199", anchor: "middle" })}
  <g transform="translate(390 773)">
    <line x1="-170" y1="0" x2="170" y2="0" stroke="#8581aa" stroke-width="3"/>
    <line x1="-170" y1="35" x2="170" y2="-35" stroke="#f3b199" stroke-width="4"/>
    <circle cx="0" cy="0" r="8" fill="#ffffff"/>
  </g>

  ${sunEarthMoonGroup({ x: 785, moonY: 495, eclipsed: true, t })}
  <line x1="1150" y1="495" x2="1370" y2="495" stroke="#f3b199" stroke-width="4" stroke-dasharray="9 8"/>
  ${textLines(1110, 718, [t.precise], { size: 20, weight: 700, fill: "#f3b199", anchor: "middle" })}
  <g transform="translate(1110 773)">
    <line x1="-170" y1="0" x2="170" y2="0" stroke="#8581aa" stroke-width="3"/>
    <line x1="-170" y1="35" x2="170" y2="-35" stroke="#f3b199" stroke-width="4"/>
    <circle cx="0" cy="0" r="8" fill="#ffffff"/>
    <path d="M -18 -20 L 0 0 L 18 20" fill="none" stroke="#ffffff" stroke-width="3"/>
  </g>

  ${textLines(750, 946, [t.tiltNote], { size: 18, fill: MUTE, anchor: "middle" })}
  </svg>`;
}

const assets = [
  ["moon-phases-orbit", orbitDiagram],
  ["moon-phases-eclipse", eclipseDiagram],
];

fs.mkdirSync(SRC, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

for (const [name, makeSvg] of assets) {
  for (const lang of ["en", "hr"]) {
    const svg = makeSvg(copy[lang]);
    const svgPath = path.join(SRC, `${name}-${lang}.svg`);
    const pngPath = path.join(OUT, `${name}-${lang}.png`);
    fs.writeFileSync(svgPath, svg, "utf8");
    await sharp(Buffer.from(svg), { density: 200 })
      .resize(W, H)
      .png({ palette: true, colours: 128 })
      .toFile(pngPath);
    console.log(`${path.relative(ROOT, svgPath)} -> ${path.relative(ROOT, pngPath)}`);
  }
}
