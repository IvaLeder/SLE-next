"use client";

import { useEffect, useId, useState } from "react";
import { useToolEventOnce } from "@/components/tools/useToolAnalytics";

type Lang = "en" | "hr";
type Hemisphere = "north" | "south";
type PhaseId =
  | "new"
  | "waxingCrescent"
  | "firstQuarter"
  | "waxingGibbous"
  | "full"
  | "waningGibbous"
  | "lastQuarter"
  | "waningCrescent";

const PHASE_ORDER: PhaseId[] = [
  "new",
  "waxingCrescent",
  "firstQuarter",
  "waxingGibbous",
  "full",
  "waningGibbous",
  "lastQuarter",
  "waningCrescent",
];

/* ------------------------------------------------------------------ */
/* Astronomy                                                           */
/* ------------------------------------------------------------------ */

/** Mean length of one cycle of phases (new Moon to new Moon), in days. */
const SYNODIC_DAYS = 29.530588;
const DAY_MS = 86_400_000;
const RAD = Math.PI / 180;

const sinD = (deg: number) => Math.sin(deg * RAD);
const cosD = (deg: number) => Math.cos(deg * RAD);
const norm360 = (deg: number) => ((deg % 360) + 360) % 360;

/**
 * How far the Moon has moved around the sky from the Sun, in degrees:
 * 0 = new Moon, 90 = first quarter, 180 = full Moon, 270 = last quarter.
 *
 * A plain "days since a known new Moon, modulo 29.53" count can be more than
 * half a day out, because the Moon speeds up and slows down along its oval
 * orbit. That is enough to show the wrong phase for a birthday. So this uses
 * the low-precision Sun and Moon positions from the Astronomical Almanac
 * (the Moon's longitude is good to about 0.3°, roughly half an hour of
 * phase), which is plenty for a date-level answer between 1900 and 2100.
 */
function elongation(ms: number): number {
  const days = ms / DAY_MS - 10957.5; // days since J2000.0 (1 Jan 2000, 12:00)
  const T = days / 36525;

  const sunMean = 280.46 + 0.9856474 * days;
  const sunAnomaly = 357.528 + 0.9856003 * days;
  const sunLon = sunMean + 1.915 * sinD(sunAnomaly) + 0.02 * sinD(2 * sunAnomaly);

  const moonLon =
    218.32 +
    481267.881 * T +
    6.29 * sinD(135.0 + 477198.87 * T) -
    1.27 * sinD(259.3 - 413335.36 * T) +
    0.66 * sinD(235.7 + 890534.22 * T) +
    0.21 * sinD(269.9 + 954397.74 * T) -
    0.19 * sinD(357.5 + 35999.05 * T) -
    0.11 * sinD(186.5 + 966404.03 * T);

  return norm360(moonLon - sunLon);
}

/** Share of the Moon's face that looks bright from Earth, 0 to 1. */
function litFraction(elong: number): number {
  return (1 - cosD(elong)) / 2;
}

/** Half a day of Moon travel either side of the exact moment, so a calendar
 *  shows "full Moon" on the same date this tool does. */
const NAMED_WINDOW = 180 / SYNODIC_DAYS;

function phaseOf(elong: number): PhaseId {
  const near = (target: number) => {
    const d = Math.abs(elong - target);
    return Math.min(d, 360 - d) <= NAMED_WINDOW;
  };
  if (near(0)) return "new";
  if (near(90)) return "firstQuarter";
  if (near(180)) return "full";
  if (near(270)) return "lastQuarter";
  if (elong < 90) return "waxingCrescent";
  if (elong < 180) return "waxingGibbous";
  if (elong < 270) return "waningGibbous";
  return "waningCrescent";
}

/** The next moment after `fromMs` when the Moon reaches `target` degrees. */
function nextMoment(fromMs: number, target: number): number {
  // Degrees still to go, as a function that falls through zero at the moment.
  const ahead = (ms: number) => norm360(target - elongation(ms));
  let lo = fromMs;
  let hi = fromMs;
  const step = DAY_MS / 4;
  for (let i = 0; i < 4 * 32; i++) {
    hi = lo + step;
    // The remaining angle jumps from near 0 back up to near 360 as we pass it.
    if (ahead(hi) > ahead(lo)) break;
    lo = hi;
  }
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (ahead(mid) > ahead(lo)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Noon UTC on a calendar date: the middle of that date for most of the world. */
function noonUtc(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day, 12);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/* ------------------------------------------------------------------ */
/* Copy                                                                */
/* ------------------------------------------------------------------ */

const MONTHS: Record<Lang, string[]> = {
  en: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ],
  hr: [
    "siječanj", "veljača", "ožujak", "travanj", "svibanj", "lipanj",
    "srpanj", "kolovoz", "rujan", "listopad", "studeni", "prosinac",
  ],
};

/** Croatian dates need the month in the genitive ("14. ožujka 2015."). */
const MONTHS_HR_GENITIVE = [
  "siječnja", "veljače", "ožujka", "travnja", "svibnja", "lipnja",
  "srpnja", "kolovoza", "rujna", "listopada", "studenoga", "prosinca",
];

function formatDate(lang: Lang, year: number, month: number, day: number): string {
  return lang === "hr"
    ? `${day}. ${MONTHS_HR_GENITIVE[month - 1]} ${year}.`
    : `${day} ${MONTHS.en[month - 1]} ${year}`;
}

const PHASE_NAMES: Record<Lang, Record<PhaseId, string>> = {
  en: {
    new: "New Moon",
    waxingCrescent: "Waxing crescent",
    firstQuarter: "First quarter",
    waxingGibbous: "Waxing gibbous",
    full: "Full Moon",
    waningGibbous: "Waning gibbous",
    lastQuarter: "Last quarter",
    waningCrescent: "Waning crescent",
  },
  hr: {
    new: "Mlađak",
    waxingCrescent: "Rastući polumjesec",
    firstQuarter: "Prva četvrt",
    waxingGibbous: "Rastući izbočeni Mjesec",
    full: "Puni Mjesec (uštap)",
    waningGibbous: "Opadajući izbočeni Mjesec",
    lastQuarter: "Zadnja četvrt",
    waningCrescent: "Opadajući polumjesec",
  },
};

/** One line per phase: what is going on, and when to look for it. */
const PHASE_FACTS: Record<Lang, Record<PhaseId, string>> = {
  en: {
    new: "The Moon sits roughly between Earth and the Sun, so the side facing us is dark and lost in the Sun's glare. You cannot see it at all.",
    waxingCrescent: "A thin bright curve that is growing night by night. Look for it low in the west just after sunset.",
    firstQuarter: "Half of the face looks bright. It is called a quarter because the Moon is a quarter of the way through its cycle. It rises around midday and is easy to spot in the afternoon.",
    waxingGibbous: "More than half is bright and still growing. It is already up when the Sun sets and stays for most of the night.",
    full: "Earth is roughly between the Sun and the Moon, so the whole face we see is lit. It rises around sunset and stays up all night.",
    waningGibbous: "The bright part has started to shrink. It rises after dark and is still in the sky the next morning.",
    lastQuarter: "The other half of the face is bright. It rises around midnight, so the best time to see it is on the way to school.",
    waningCrescent: "Only a narrowing curve is left before the cycle starts again. Early birds can find it in the east before sunrise.",
  },
  hr: {
    new: "Mjesec je približno između Zemlje i Sunca, pa je strana okrenuta prema nama tamna i izgubljena u Sunčevu sjaju. Uopće ga ne možemo vidjeti.",
    waxingCrescent: "Uzak svijetli srp koji raste iz noći u noć. Potražite ga nisko na zapadu odmah nakon zalaska Sunca.",
    firstQuarter: "Svijetli polovina vidljive ploče. Zove se četvrt jer je Mjesec prošao četvrtinu ciklusa. Izlazi oko podneva i lako ga je uočiti poslijepodne.",
    waxingGibbous: "Svijetli više od polovine i dalje raste. Već je na nebu kad Sunce zađe i ostaje veći dio noći.",
    full: "Zemlja je približno između Sunca i Mjeseca, pa je cijela strana koju gledamo osvijetljena. Izlazi oko zalaska Sunca i ostaje na nebu cijelu noć.",
    waningGibbous: "Osvijetljeni dio počeo se smanjivati. Izlazi nakon što padne mrak i još je na nebu sljedećeg jutra.",
    lastQuarter: "Svijetli druga polovina vidljive ploče. Izlazi oko ponoći, pa ga je najlakše vidjeti ujutro na putu do škole.",
    waningCrescent: "Ostao je samo sve tanji srp prije nego što ciklus krene ispočetka. Ranoranioci ga mogu pronaći na istoku prije izlaska Sunca.",
  },
};

const COPY = {
  en: {
    tonightEyebrow: "The Moon right now",
    loading: "Looking up at the sky…",
    lit: (pct: number) => `${pct}% of the face is lit`,
    dayOfCycle: (day: string) => `Day ${day} of the 29.5-day cycle`,
    growing: "Growing (waxing)",
    shrinking: "Shrinking (waning)",
    nextFull: "Next full Moon",
    nextNew: "Next new Moon",
    cycleLabel: "Where the Moon is in its cycle",
    birthdayTitle: "What did the Moon look like on your birthday?",
    birthdayIntro: "Pick the day you were born, or any date from 1900 to 2100.",
    day: "Day",
    month: "Month",
    year: "Year",
    yearHint: "2016",
    yearRange: "Type a year from 1900 to 2100.",
    choose: "Choose",
    hemisphere: "Where do you live?",
    north: "Northern half of Earth",
    south: "Southern half of Earth",
    hemisphereNote:
      "The phase is the same everywhere on Earth at the same moment. From the southern half of the world the Moon simply looks flipped.",
    empty: "Choose a day, a month and a year to see the Moon from that date.",
    resultOn: (date: string) => `The Moon on ${date}`,
    futureOn: (date: string) => `The Moon will look like this on ${date}`,
    sameTitle: "The same Moon, again",
    sameSome:
      "On the same date 19 years later, and 19 years after that, the Moon is back to nearly the same shape, give or take a day.",
    yearsLater: (n: number) => `${n} years later`,
    sameWhy:
      "That is no accident. Every 19 years the Moon's phases land on almost the same calendar dates again. Astronomers call it the Metonic cycle, and people have used it to build calendars for more than 2,000 years.",
    nextBirthday: (date: string) => `Your next birthday, ${date}`,
    moonAlt: (name: string, pct: number) => `The Moon as a ${name.toLowerCase()}, ${pct}% lit`,
    approx:
      "Worked out for the middle of the day in world time, so right at a changeover it can be one phase away from what you saw in your own sky.",
  },
  hr: {
    tonightEyebrow: "Mjesec upravo sada",
    loading: "Gledamo u nebo…",
    lit: (pct: number) => `Osvijetljeno je ${pct} % vidljive ploče`,
    dayOfCycle: (day: string) => `${day}. dan ciklusa od 29,5 dana`,
    growing: "Raste",
    shrinking: "Opada",
    nextFull: "Sljedeći puni Mjesec",
    nextNew: "Sljedeći mlađak",
    cycleLabel: "Gdje je Mjesec u svom ciklusu",
    birthdayTitle: "Kako je Mjesec izgledao na vaš rođendan?",
    birthdayIntro: "Odaberite dan kada ste rođeni ili bilo koji datum od 1900. do 2100.",
    day: "Dan",
    month: "Mjesec",
    year: "Godina",
    yearHint: "2016",
    yearRange: "Upišite godinu od 1900. do 2100.",
    choose: "Odaberite",
    hemisphere: "Gdje živite?",
    north: "Sjeverna polutka",
    south: "Južna polutka",
    hemisphereNote:
      "Mijena je u istom trenutku jednaka svugdje na Zemlji. S južne polutke Mjesec samo izgleda zrcalno okrenut.",
    empty: "Odaberite dan, mjesec i godinu da vidite Mjesec tog datuma.",
    resultOn: (date: string) => `Mjesec ${date}`,
    futureOn: (date: string) => `Ovako će Mjesec izgledati ${date}`,
    sameTitle: "Isti Mjesec, opet",
    sameSome:
      "Na isti datum 19 godina poslije, pa opet 19 godina nakon toga, Mjesec se vraća u gotovo isti oblik, dan više ili manje.",
    yearsLater: (n: number) => `${n} godina poslije`,
    sameWhy:
      "To nije slučajnost. Svakih 19 godina Mjesečeve mijene ponovno padaju na gotovo iste datume u kalendaru. Astronomi to zovu Metonov ciklus, a ljudi pomoću njega slažu kalendare već više od 2000 godina.",
    nextBirthday: (date: string) => `Vaš sljedeći rođendan, ${date}`,
    moonAlt: (name: string, pct: number) => `Mjesec: ${name.toLowerCase()}, osvijetljeno ${pct} %`,
    approx:
      "Izračunato za sredinu dana po svjetskom vremenu, pa se baš na prijelazu može razlikovati za jednu mijenu od onoga što ste vidjeli na svom nebu.",
  },
} as const;

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

/** Dark patches (the lunar "seas"), as [x, y, radius] on a disc of radius 1. */
const SEAS: [number, number, number][] = [
  [-0.38, -0.36, 0.26],
  [0.12, -0.42, 0.2],
  [0.4, -0.12, 0.17],
  [-0.12, 0.02, 0.22],
  [-0.48, 0.2, 0.13],
  [0.22, 0.34, 0.12],
];

function MoonDisc({
  elong,
  hemisphere,
  size,
  label,
}: {
  elong: number;
  hemisphere: Hemisphere;
  size: number;
  label?: string;
}) {
  const clipId = useId();
  const k = litFraction(elong);
  const waxing = elong < 180;
  // The edge of the sunlit part is half an ellipse: flat at the quarters,
  // a full circle at new and full Moon.
  const rx = Math.abs(1 - 2 * k);
  const lit = `M0-1A1 1 0 0 1 0 1A${rx.toFixed(4)} 1 0 0 ${k < 0.5 ? 0 : 1} 0-1Z`;
  // Drawn lit-on-the-right (a growing Moon seen from the north), then mirrored
  // for a shrinking Moon, and mirrored once more for southern skies.
  const litOnRight = waxing !== (hemisphere === "south");

  return (
    <svg
      viewBox="-1.08 -1.08 2.16 2.16"
      width={size}
      height={size}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="shrink-0"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={lit} />
        </clipPath>
      </defs>
      <g transform={litOnRight ? undefined : "scale(-1 1)"}>
        <circle r="1" fill="#27304a" />
        <g clipPath={`url(#${clipId})`}>
          <circle r="1" fill="#f3efe2" />
        </g>
      </g>
      {/* The seas stay put: we always see the same face of the Moon. */}
      <g
        transform={hemisphere === "south" ? "rotate(180)" : undefined}
        fill="#1b2238"
        opacity="0.16"
      >
        {SEAS.map(([x, y, r]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <circle r="1" fill="none" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="0.02" />
    </svg>
  );
}

/** A few fixed stars behind the big Moon; decoration only. */
const STARS: [number, number, number][] = [
  [8, 14, 1.4], [22, 70, 1], [35, 28, 0.9], [61, 10, 1.2], [78, 62, 1],
  [90, 24, 1.5], [70, 86, 0.9], [14, 88, 1.1], [48, 92, 0.8], [94, 78, 1],
];

function Sky({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#111830] p-5 text-white sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {STARS.map(([x, y, r]) => (
          <span
            key={`${x},${y}`}
            className="absolute rounded-full bg-white opacity-50"
            style={{ left: `${x}%`, top: `${y}%`, width: r * 2, height: r * 2 }}
          />
        ))}
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tool                                                                */
/* ------------------------------------------------------------------ */

const STORE_HEMISPHERE = "moon-phase:hemisphere";
const YEAR_MIN = 1900;
const YEAR_MAX = 2100;

export default function MoonPhase({ lang = "en" }: { lang?: Lang }) {
  const t = COPY[lang];
  const names = PHASE_NAMES[lang];
  const uid = useId();
  const trackResult = useToolEventOnce("tool_result", "moon-phase", lang);

  const [now, setNow] = useState<number | null>(null);
  const [hemisphere, setHemisphere] = useState<Hemisphere>("north");
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");

  /* "Now" and the saved hemisphere only exist in the browser. Reading them in
   * the first render would differ from the server HTML and break hydration, so
   * they are filled in once after mount; hence the scoped rule disable. */
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- see comment above */
    setNow(Date.now());
    try {
      if (localStorage.getItem(STORE_HEMISPHERE) === "south") setHemisphere("south");
    } catch {
      /* private mode or blocked storage: keep the default */
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const chooseHemisphere = (h: Hemisphere) => {
    setHemisphere(h);
    try {
      localStorage.setItem(STORE_HEMISPHERE, h);
    } catch {
      /* not saved; the choice still applies for this visit */
    }
  };

  const typedYear = Math.trunc(Number(year));
  const yearOk = typedYear >= YEAR_MIN && typedYear <= YEAR_MAX;
  const y = yearOk ? typedYear : 0;
  const m = Number(month);
  const maxDay = y && m ? daysInMonth(y, m) : m === 2 ? 29 : m ? daysInMonth(2001, m) : 31;
  const d = Math.min(Number(day), maxDay);
  const hasDate = Boolean(y && m && d);

  const pct = (elong: number) => Math.round(litFraction(elong) * 100);
  const cycleDay = (elong: number) =>
    ((elong / 360) * SYNODIC_DAYS + 1).toLocaleString(lang === "hr" ? "hr-HR" : "en-US", {
      maximumFractionDigits: 0,
    });
  /** " · Growing" or " · Shrinking"; left out at new and full Moon, the turning points. */
  const trend = (elong: number) => {
    const phase = phaseOf(elong);
    if (phase === "new" || phase === "full") return "";
    return ` · ${elong < 180 ? t.growing : t.shrinking}`;
  };
  const dateOfMoment = (ms: number) => {
    const dt = new Date(ms); // shown in the visitor's own time zone
    return formatDate(lang, dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  };

  /** The row of eight named phases, with the current one marked. */
  function cycleStrip(current: PhaseId, dark: boolean) {
    return (
      <ol
        aria-label={t.cycleLabel}
        className={`mt-5 grid grid-cols-8 gap-1 ${dark ? "" : "rounded-xl bg-[#111830] p-1.5"}`}
      >
        {PHASE_ORDER.map((id, i) => {
          const active = id === current;
          return (
            <li
              key={id}
              aria-current={active ? "step" : undefined}
              title={names[id]}
              className={`flex flex-col items-center rounded-lg py-1.5 ${
                active ? "bg-white/15 ring-1 ring-white/40" : ""
              }`}
            >
              <MoonDisc elong={i * 45} hemisphere={hemisphere} size={26} />
              <span className="sr-only">{names[id]}</span>
            </li>
          );
        })}
      </ol>
    );
  }

  /* ---- Birthday result ---- */
  let birthday: React.ReactNode = (
    <p className="mt-5 text-sm text-gray-500">
      {year.length === 4 && !yearOk ? t.yearRange : t.empty}
    </p>
  );

  if (hasDate) {
    const moment = noonUtc(y, m, d);
    const elong = elongation(moment);
    const phase = phaseOf(elong);
    const isFuture = now !== null && moment > now;

    // The same date 19, 38, 57 and 76 years on: the Metonic cycle brings the
    // Moon back to nearly the same phase (within a day or two; the calendar's
    // leap days and the Moon's uneven speed keep it from being exact).
    const repeats = [19, 38, 57, 76]
      .filter((age) => y + age <= YEAR_MAX)
      .map((age) => {
        const dd = Math.min(d, daysInMonth(y + age, m));
        return { age, year: y + age, elong: elongation(noonUtc(y + age, m, dd)) };
      });

    // The next time this day and month comes round.
    let upcoming: { date: string; elong: number } | null = null;
    if (now !== null && !isFuture) {
      const today = new Date(now);
      let ny = today.getFullYear();
      const passed =
        m < today.getMonth() + 1 || (m === today.getMonth() + 1 && d < today.getDate());
      if (passed) ny += 1;
      if (ny <= YEAR_MAX) {
        const nd = Math.min(d, daysInMonth(ny, m));
        upcoming = { date: formatDate(lang, ny, m, nd), elong: elongation(noonUtc(ny, m, nd)) };
      }
    }

    const dateText = formatDate(lang, y, m, d);

    birthday = (
      <div className="mt-5" aria-live="polite">
        <div className="flex flex-col items-center gap-5 rounded-2xl border border-gray-100 bg-gray-50 p-5 sm:flex-row sm:items-start">
          <div className="rounded-full bg-[#111830] p-3">
            <MoonDisc
              elong={elong}
              hemisphere={hemisphere}
              size={132}
              label={t.moonAlt(names[phase], pct(elong))}
            />
          </div>
          <div className="min-w-0 text-center sm:text-left">
            <p className="text-sm font-medium text-gray-500">
              {isFuture ? t.futureOn(dateText) : t.resultOn(dateText)}
            </p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{names[phase]}</p>
            <p className="mt-1 text-sm text-gray-600">
              {t.lit(pct(elong))}
              {trend(elong)}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-gray-700">{PHASE_FACTS[lang][phase]}</p>
          </div>
        </div>

        {cycleStrip(phase, false)}

        {repeats.length > 0 && (
          <div className="mt-5 rounded-xl border border-brand/15 bg-brand-soft/50 p-4">
            <p className="font-semibold text-gray-900">
              <span aria-hidden="true">🔁</span> {t.sameTitle}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-gray-700">{t.sameSome}</p>
            <ul className="mt-3 flex flex-wrap gap-3">
              {repeats.map((r) => (
                <li
                  key={r.age}
                  className="flex items-center gap-2.5 rounded-xl bg-[#111830] py-2 pl-2 pr-3.5 text-white"
                >
                  <MoonDisc elong={r.elong} hemisphere={hemisphere} size={38} />
                  <span className="text-sm leading-tight">
                    <span className="block font-semibold">{t.yearsLater(r.age)}</span>
                    <span className="block text-indigo-200">
                      {r.year} · {pct(r.elong)}%
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm leading-relaxed text-gray-600">{t.sameWhy}</p>
          </div>
        )}

        {upcoming && (
          <div className="mt-4 flex items-center gap-4 rounded-xl border border-gray-100 p-4">
            <div className="rounded-full bg-[#111830] p-1.5">
              <MoonDisc elong={upcoming.elong} hemisphere={hemisphere} size={44} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-500">{t.nextBirthday(upcoming.date)}</p>
              <p className="font-semibold text-gray-900">
                {names[phaseOf(upcoming.elong)]}
                <span className="font-normal text-gray-500"> · {pct(upcoming.elong)}%</span>
              </p>
            </div>
          </div>
        )}

        <p className="mt-4 text-xs leading-relaxed text-gray-500">{t.approx}</p>
      </div>
    );
  }

  const selectClass =
    "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand";

  const nowElong = now === null ? null : elongation(now);

  return (
    <div className="not-prose rounded-2xl border border-gray-100 bg-white p-5 font-sans shadow-sm">
      {/* ---- The Moon right now ---- */}
      <Sky>
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-200">
          {t.tonightEyebrow}
        </p>
        {now === null || nowElong === null ? (
          <p className="mt-3 flex min-h-[9.5rem] items-center text-sm text-indigo-100">{t.loading}</p>
        ) : (
          <>
            <div className="mt-3 flex flex-col items-center gap-5 sm:flex-row">
              <MoonDisc
                elong={nowElong}
                hemisphere={hemisphere}
                size={150}
                label={t.moonAlt(names[phaseOf(nowElong)], pct(nowElong))}
              />
              <div className="min-w-0 text-center sm:text-left">
                <p className="text-2xl font-bold">{names[phaseOf(nowElong)]}</p>
                <p className="mt-1 text-sm text-indigo-100">
                  {t.lit(pct(nowElong))}
                  {trend(nowElong)}
                </p>
                <p className="mt-0.5 text-sm text-indigo-200">{t.dayOfCycle(cycleDay(nowElong))}</p>
                <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  <div>
                    <dt className="text-indigo-200">{t.nextFull}</dt>
                    <dd className="font-semibold">{dateOfMoment(nextMoment(now, 180))}</dd>
                  </div>
                  <div>
                    <dt className="text-indigo-200">{t.nextNew}</dt>
                    <dd className="font-semibold">{dateOfMoment(nextMoment(now, 0))}</dd>
                  </div>
                </dl>
              </div>
            </div>
            {cycleStrip(phaseOf(nowElong), true)}
          </>
        )}
      </Sky>

      {/* ---- Birthday ---- */}
      <h3 className="mt-7 text-xl font-bold text-gray-900">{t.birthdayTitle}</h3>
      <p className="mt-1 text-sm text-gray-600">{t.birthdayIntro}</p>

      <div className="mt-4 grid grid-cols-3 gap-3 sm:max-w-md">
        <div>
          <label htmlFor={`${uid}-day`} className="block text-sm font-medium text-gray-600">
            {t.day}
          </label>
          <select
            id={`${uid}-day`}
            value={day ? String(d) : ""}
            onChange={(e) => {
              setDay(e.target.value);
              if (e.target.value && month && year) trackResult("date");
            }}
            className={selectClass}
          >
            <option value="">{t.choose}</option>
            {Array.from({ length: maxDay }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${uid}-month`} className="block text-sm font-medium text-gray-600">
            {t.month}
          </label>
          <select
            id={`${uid}-month`}
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              if (e.target.value && day && year) trackResult("date");
            }}
            className={selectClass}
          >
            <option value="">{t.choose}</option>
            {MONTHS[lang].map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${uid}-year`} className="block text-sm font-medium text-gray-600">
            {t.year}
          </label>
          <input
            id={`${uid}-year`}
            type="number"
            inputMode="numeric"
            min={YEAR_MIN}
            max={YEAR_MAX}
            placeholder={t.yearHint}
            value={year}
            onChange={(e) => {
              setYear(e.target.value.slice(0, 4));
              if (e.target.value && day && month) trackResult("date");
            }}
            className={selectClass}
          />
        </div>
      </div>

      {birthday}

      {/* ---- Hemisphere ---- */}
      <div className="mt-6 border-t border-gray-100 pt-4">
        <p className="text-sm font-medium text-gray-600">{t.hemisphere}</p>
        <div
          role="group"
          aria-label={t.hemisphere}
          className="mt-2 inline-flex overflow-hidden rounded-lg border border-gray-300"
        >
          {(["north", "south"] as const).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => chooseHemisphere(h)}
              aria-pressed={hemisphere === h}
              className={`px-4 py-2 text-sm font-semibold transition-colors ${
                hemisphere === h ? "bg-brand text-white" : "bg-white text-gray-600 hover:bg-gray-50"
              }`}
            >
              {h === "north" ? t.north : t.south}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-gray-500">{t.hemisphereNote}</p>
      </div>
    </div>
  );
}
