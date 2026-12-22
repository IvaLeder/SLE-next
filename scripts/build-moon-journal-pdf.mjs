#!/usr/bin/env node
/**
 * Build the two-page Moon observation journal in English and Croatian.
 *
 * Usage: node scripts/build-moon-journal-pdf.mjs       (both languages)
 *        node scripts/build-moon-journal-pdf.mjs en    (one language)
 *
 * Print-styled HTML is rendered through headless Chrome to public/downloads/.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME =
  process.env.CHROME_PATH ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const HOST = "stemlittleexplorers.com";
const requestedLang = process.argv[2];
const languages = requestedLang ? [requestedLang] : ["en", "hr"];

const PDF_FILE = {
  en: "moon-observation-journal.pdf",
  hr: "dnevnik-promatranja-mjeseca.pdf",
};

const copy = {
  en: {
    brand: "STEM Little Explorers",
    title: "My Moon observation journal",
    subtitle:
      "Make eight observations over 3 to 4 weeks. Draw what you see before checking the phase guide.",
    safetyTitle: "Daytime safety",
    safety:
      "Use only your eyes and keep the Sun behind a building or tree. Never point binoculars, a telescope or a camera near the Sun.",
    guide: "Phase guide",
    guideNote:
      "This common Northern Hemisphere orientation may look rotated from your location. Follow the order, not left or right.",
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
    observation: "Observation",
    date: "Date",
    time: "Local time",
    weather: "Weather",
    clear: "clear",
    clouds: "clouds",
    direction: "Direction",
    height: "Height",
    low: "low",
    middle: "middle",
    high: "high",
    draw: "Shade the part that looked dark",
    phaseGuess: "My phase guess",
    change: "Growing / shrinking / not sure",
    notice: "One more thing I noticed",
    extraNotes: "My observing place and extra sky notes",
    lookBack: "Look back at your observations",
    reflectionIntro:
      "Use your drawings as evidence. It is fine to revise your first idea.",
    questions: [
      "What pattern did the illuminated shape follow?",
      "Did the Moon appear in the same part of the sky each time? What changed?",
      "What evidence shows that Earth's shadow does not cause the ordinary phases?",
      "My first prediction was... Now I think...",
    ],
    page: "Page",
    article: `${HOST}/en/moon-phases-for-kids`,
  },
  hr: {
    brand: "STEM Little Explorers",
    title: "Moj dnevnik promatranja Mjeseca",
    subtitle:
      "Promatraj Mjesec osam puta tijekom 3 do 4 tjedna. Nacrtaj što vidiš prije provjere vodiča kroz mijene.",
    safetyTitle: "Sigurno promatranje danju",
    safety:
      "Koristi samo oči i zakloni Sunce zgradom ili stablom. Nikada ne usmjeravaj dalekozor, teleskop ili fotoaparat blizu Sunca.",
    guide: "Vodič kroz mijene",
    guideNote:
      "Ovaj čest pogled sa sjeverne polutke može biti zakrenut u odnosu na tvoj. Prati redoslijed, a ne lijevu ili desnu stranu.",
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
    observation: "Promatranje",
    date: "Datum",
    time: "Lokalno vrijeme",
    weather: "Vrijeme",
    clear: "vedro",
    clouds: "oblaci",
    direction: "Smjer",
    height: "Visina",
    low: "nisko",
    middle: "srednje",
    high: "visoko",
    draw: "Osjenčaj dio koji je izgledao taman",
    phaseGuess: "Moja pretpostavka mijene",
    change: "Raste / opada / nisam siguran ili sigurna",
    notice: "Još nešto što sam primijetio ili primijetila",
    extraNotes: "Mjesto promatranja i dodatne bilješke o nebu",
    lookBack: "Osvrni se na svoja promatranja",
    reflectionIntro:
      "Upotrijebi crteže kao dokaze. U redu je promijeniti prvu pretpostavku.",
    questions: [
      "Koji je uzorak slijedio osvijetljeni oblik?",
      "Je li Mjesec svaki put bio na istom dijelu neba? Što se promijenilo?",
      "Koji dokaz pokazuje da Zemljina sjena ne uzrokuje obične mijene?",
      "Moja prva pretpostavka bila je... Sada mislim...",
    ],
    page: "Stranica",
    article: `${HOST}/hr/mjeseceve-mijene-za-djecu`,
  },
};

const esc = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

function phaseShape(fraction, waxing, radius = 22) {
  let lit = "";
  if (fraction >= 0.999) {
    lit = `<circle cx="0" cy="0" r="${radius}" fill="#f3dfaa"/>`;
  } else if (fraction > 0.001) {
    const terminator = radius * (1 - 2 * fraction);
    const control = (4 * terminator) / 3;
    lit = `<path d="M 0 ${-radius} A ${radius} ${radius} 0 0 1 0 ${radius} C ${control.toFixed(2)} ${radius} ${control.toFixed(2)} ${-radius} 0 ${-radius} Z" fill="#f3dfaa"/>`;
  }
  const flip = waxing ? "" : " scale(-1 1)";
  return `<g transform="translate(24 24)${flip}">
    <circle r="${radius}" fill="#2c2940"/>
    ${lit}
    <circle r="${radius}" fill="none" stroke="#77738d" stroke-width="1.2"/>
  </g>`;
}

function phaseGuide(t) {
  const fractions = [0, 0.18, 0.5, 0.82, 1, 0.82, 0.5, 0.18];
  return `<section class="guide">
    <div class="guide-head"><h2>${esc(t.guide)}</h2><p>${esc(t.guideNote)}</p></div>
    <div class="phases">${t.phases
      .map(
        (label, index) => `<div class="phase">
          <svg viewBox="0 0 48 48" aria-hidden="true">${phaseShape(fractions[index], index <= 4)}</svg>
          <div>${label.map(esc).join("<br>")}</div>
        </div>`,
      )
      .join("")}</div>
  </section>`;
}

const box = `<span class="box"></span>`;

function observationCard(number, t) {
  return `<section class="observation">
    <div class="obs-head"><h2>${esc(t.observation)} ${number}</h2><span>${esc(t.date)}: __________________</span></div>
    <div class="obs-meta">
      <span>${esc(t.time)}: __________</span>
      <span>${esc(t.weather)}: ${box} ${esc(t.clear)} &nbsp; ${box} ${esc(t.clouds)}</span>
    </div>
    <div class="obs-body">
      <div class="draw">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43" fill="#fff" stroke="#8b879c" stroke-width="2"/></svg>
        <div>${esc(t.draw)}</div>
      </div>
      <div class="fields">
        <div><b>${esc(t.direction)}:</b> N &nbsp; E &nbsp; S &nbsp; W</div>
        <div><b>${esc(t.height)}:</b> ${box} ${esc(t.low)} &nbsp; ${box} ${esc(t.middle)} &nbsp; ${box} ${esc(t.high)}</div>
        <div><b>${esc(t.phaseGuess)}:</b></div><div class="line"></div>
        <div class="change">${esc(t.change)}</div>
      </div>
    </div>
    <div class="notice"><b>${esc(t.notice)}:</b><div class="line"></div></div>
  </section>`;
}

function reflection(t) {
  return `<section class="reflection">
    <h2>${esc(t.lookBack)}</h2>
    <p>${esc(t.reflectionIntro)}</p>
    <div class="questions">${t.questions
      .map(
        (question, index) => `<div class="question"><b>${index + 1}. ${esc(question)}</b><div class="answer"></div><div class="answer"></div></div>`,
      )
      .join("")}</div>
  </section>`;
}

function extraNotes(t) {
  return `<section class="extra-notes"><b>${esc(t.extraNotes)}</b>${Array.from(
    { length: 5 },
    () => '<div class="extra-line"></div>',
  ).join("")}</section>`;
}

function footer(t, pageNumber) {
  return `<footer><span>${esc(t.article)}</span><span>${esc(t.page)} ${pageNumber} / 2</span></footer>`;
}

function html(lang) {
  const t = copy[lang];
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${t.title}</title><style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body { margin: 0; padding: 0; }
    body { font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif; color: #2c2940; }
    .page { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; background: #fffaf2; padding: 10mm 13mm 13mm; }
    .page:last-child { page-break-after: auto; }
    .brand { color: #fb6f52; font-size: 9pt; font-weight: 800; letter-spacing: .5px; text-transform: uppercase; }
    h1 { margin: 1.5mm 0 1mm; font-size: 22pt; line-height: 1.05; }
    .subtitle { margin: 0 0 3mm; color: #5f5b70; font-size: 10pt; line-height: 1.35; }
    .safety { display: grid; grid-template-columns: 27mm 1fr; gap: 3mm; align-items: center; background: #fff0e9; border-left: 1.5mm solid #fb6f52; border-radius: 2mm; padding: 2.5mm 3.5mm; margin-bottom: 3mm; }
    .safety b { color: #be4c34; font-size: 9pt; }
    .safety span { color: #5f5b70; font-size: 8.2pt; line-height: 1.3; }
    .guide { background: #171632; color: white; border-radius: 3mm; padding: 3mm 4mm 3.5mm; margin-bottom: 4mm; }
    .guide-head { display: flex; gap: 5mm; align-items: baseline; justify-content: space-between; }
    .guide h2 { margin: 0; color: #f4dfac; font-size: 11.5pt; }
    .guide p { margin: 0; max-width: 130mm; color: #c9c6df; text-align: right; font-size: 6.8pt; line-height: 1.2; }
    .phases { display: grid; grid-template-columns: repeat(8, 1fr); gap: 1.5mm; margin-top: 2mm; }
    .phase { text-align: center; color: #fff; font-size: 6.3pt; font-weight: 700; line-height: 1.12; }
    .phase svg { display: block; width: 10.5mm; height: 10.5mm; margin: 0 auto 1mm; }
    .obs-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; }
    .observation { min-height: 61mm; border: .45mm solid #d7d1c4; border-radius: 3mm; background: #fff; padding: 3mm 3.5mm; }
    .obs-head { display: flex; align-items: baseline; justify-content: space-between; border-bottom: .35mm solid #eee8dc; padding-bottom: 1.2mm; }
    .obs-head h2 { margin: 0; color: #fb6f52; font-size: 11.5pt; }
    .obs-head span, .obs-meta { color: #615d70; font-size: 7.6pt; }
    .obs-meta { display: flex; justify-content: space-between; gap: 2mm; margin: 1.5mm 0; }
    .box { display: inline-block; width: 2.8mm; height: 2.8mm; border: .35mm solid #8b879c; border-radius: .5mm; vertical-align: -.45mm; }
    .obs-body { display: grid; grid-template-columns: 28mm 1fr; gap: 3mm; align-items: center; }
    .draw { text-align: center; color: #8b879c; font-size: 6pt; line-height: 1.1; }
    .draw svg { width: 24mm; height: 24mm; display: block; margin: 0 auto .5mm; }
    .fields { color: #4d495e; font-size: 7.6pt; line-height: 1.45; }
    .fields > div { margin-bottom: .8mm; }
    .line { height: 3.5mm; border-bottom: .3mm solid #c9c3b7; }
    .change { color: #8b879c; font-size: 6.6pt; }
    .notice { color: #4d495e; font-size: 7.5pt; margin-top: 1mm; }
    .extra-notes { height: 48mm; border: .45mm dashed #c8c3b8; border-radius: 3mm; background: rgba(255,255,255,.55); margin-top: 4mm; padding: 3mm 4mm; color: #5f5b70; font-size: 8.5pt; }
    .extra-line { height: 7.2mm; border-bottom: .3mm solid #d7d1c4; }
    .page-two-head { display: flex; align-items: end; justify-content: space-between; margin-bottom: 3mm; }
    .page-two-head h1 { margin: 0; font-size: 17pt; }
    .page-two-head span { color: #8b879c; font-size: 8pt; }
    .reflection { background: #f0eefb; border: .45mm solid #c8c3e7; border-radius: 3mm; padding: 3.5mm 4mm; margin-top: 4mm; }
    .reflection h2 { color: #4f46e5; font-size: 13pt; margin: 0 0 1mm; }
    .reflection p { color: #5f5b70; font-size: 8pt; margin: 0 0 2mm; }
    .questions { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm 5mm; }
    .question { color: #3f3b52; font-size: 7.8pt; line-height: 1.25; }
    .answer { height: 5.2mm; border-bottom: .3mm solid #aaa4c9; }
    footer { position: absolute; left: 13mm; right: 13mm; bottom: 6.5mm; display: flex; justify-content: space-between; color: #9994a5; font-size: 7pt; }
  </style></head><body>
    <div class="page">
      <div class="brand">${esc(t.brand)}</div>
      <h1>${esc(t.title)}</h1>
      <p class="subtitle">${esc(t.subtitle)}</p>
      <div class="safety"><b>${esc(t.safetyTitle)}</b><span>${esc(t.safety)}</span></div>
      ${phaseGuide(t)}
      <div class="obs-grid">${[1, 2, 3, 4].map((number) => observationCard(number, t)).join("")}</div>
      ${extraNotes(t)}
      ${footer(t, 1)}
    </div>
    <div class="page">
      <div class="page-two-head"><h1>${esc(t.title)}</h1><span>${esc(t.brand)}</span></div>
      <div class="obs-grid">${[5, 6, 7, 8].map((number) => observationCard(number, t)).join("")}</div>
      ${reflection(t)}
      ${footer(t, 2)}
    </div>
  </body></html>`;
}

if (!fs.existsSync(CHROME)) {
  console.error(`Chrome not found at: ${CHROME}\nSet CHROME_PATH to your Chrome binary.`);
  process.exit(1);
}

for (const lang of languages) {
  if (!copy[lang] || !PDF_FILE[lang]) {
    console.error(`Unknown language: ${lang}`);
    process.exitCode = 1;
    continue;
  }

  const htmlPath = path.join(os.tmpdir(), `moon-observation-journal-${lang}.html`);
  const outputPath = path.join(ROOT, "public/downloads", PDF_FILE[lang]);
  fs.writeFileSync(htmlPath, html(lang), "utf8");
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  console.log(`Rendering ${lang} -> ${path.relative(ROOT, outputPath)} ...`);
  execFileSync(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-pdf-header-footer",
      "--run-all-compositor-stages-before-draw",
      "--virtual-time-budget=5000",
      `--print-to-pdf=${outputPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  fs.unlinkSync(htmlPath);
  console.log(`  done (${Math.round(fs.statSync(outputPath).size / 1024)} KB)`);
}
