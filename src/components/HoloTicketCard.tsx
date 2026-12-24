import { useEffect, useLayoutEffect, useRef, useState } from "react";
import OptionsPanel from "./OptionsPanel";
import { useMediaQuery } from "../lib/useMediaQuery";
import { readTicketFields } from "../lib/ocr";
import {
  BG_SWATCHES,
  HEX_COLOR,
  HOLO_SWATCHES,
  getHoloColors,
  type HoloInkChoice,
} from "../lib/holoTheme";
import { findTeam } from "../lib/teams";
import {
  createOrientationCalibration,
  mapOrientationToCard,
  requestDeviceOrientationPermission,
  supportsDeviceOrientation,
  type OrientationCalibration,
} from "../lib/deviceOrientation";
import {
  DEFAULT_TICKET,
  EMPTY_TICKET,
  SPARKLE_MARK,
  cropQrFromImage,
  makePlaceholderQR,
  type TicketData,
} from "../lib/ticket";
import {
  translate,
  type Language,
  type MessageKey,
  type Translate,
  type TranslateParams,
} from "../lib/i18n";
import {
  censorSensitiveContent,
  createExportSheet,
  fitExportNote,
} from "../lib/exportUtils";
import { track } from "../lib/analytics";
import {
  NOTE_ART_EFFECTS as NEON_EFFECTS,
  NOTE_ART_DEFAULT_EFFECT as NEON_DEFAULT_EFFECT,
  NOTE_ART_DEFAULT_SIZE as NEON_DEFAULT_SIZE,
  NOTE_ART_DEFAULT_POS_X as NEON_DEFAULT_POS_X,
  findNoteArt,
  type NoteArtOption,
} from "../lib/noteArt";

type StatusItem = {
  key: MessageKey;
  params?: TranslateParams;
};

function StatusMessage({ items, t }: { items: StatusItem[]; t: Translate }) {
  const text = items.map(({ key, params }) => t(key, params)).join(" · ");
  return (
    <p className="hint" id="status" role="status" aria-live="polite">
      {text}
    </p>
  );
}

const HOLO_PEARL_COLORS = [
  "#b9fae1",
  "#f4dcdb",
  "#cfb3c9",
  "#a0a2c6",
  "#b7e8e4",
  "#b9fae1",
] as const;

function HoloGradient({
  id,
  icon = false,
  rule = false,
  highlight = false,
}: {
  id: string;
  icon?: boolean;
  rule?: boolean;
  highlight?: boolean;
}) {
  const userSpace = icon || rule;
  return (
    <linearGradient
      id={id}
      gradientUnits={userSpace ? "userSpaceOnUse" : "objectBoundingBox"}
      x1="0"
      y1="0"
      x2={icon ? "50" : "100%"}
      y2={icon ? "50" : rule ? "0" : "100%"}
      data-kickoff-shine={highlight ? "true" : undefined}
      data-shine-scale={
        highlight && icon ? "icon" : highlight && rule ? "rule" : undefined
      }
    >
      {highlight ? (
        <>
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="42%" stopColor="#fff" stopOpacity="0" />
          <stop offset="50%" stopColor="#fff" stopOpacity=".95" />
          <stop offset="58%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </>
      ) : (
        HOLO_PEARL_COLORS.map((color, index) => (
          <stop
            key={`${color}-${index}`}
            offset={`${index * 20}%`}
            stopColor={color}
          />
        ))
      )}
    </linearGradient>
  );
}

function HoloGradientDefs() {
  return (
    <svg className="holo-gradient-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <HoloGradient id="holo-pearl-icon" icon />
        <HoloGradient id="holo-pearl-text" />
        <HoloGradient id="holo-pearl-rule" rule />
        <HoloGradient id="holo-pearl-highlight" highlight />
        <HoloGradient id="holo-pearl-icon-highlight" icon highlight />
        <HoloGradient id="holo-pearl-rule-highlight" rule highlight />
      </defs>
    </svg>
  );
}

const kickoffTextStyle: React.CSSProperties = {
  fontFamily: "var(--display)",
  fontWeight: 900,
  letterSpacing: ".01em",
};

function updateKickoffShine(card: HTMLDivElement, x: number) {
  const ruleWidth =
    card.querySelector<SVGElement>(".kickoff-rule")?.getBoundingClientRect()
      .width || 1;
  card
    .querySelectorAll<SVGLinearGradientElement>("[data-kickoff-shine]")
    .forEach((gradient) => {
      const scale =
        gradient.dataset.shineScale === "rule"
          ? ruleWidth
          : gradient.dataset.shineScale === "icon"
            ? 50
            : 1;
      gradient.setAttribute(
        "gradientTransform",
        `translate(${(50 - x) * 0.015 * scale} 0)`,
      );
    });
}

function KickoffMark() {
  return (
    <svg
      className="kickoff-mark"
      viewBox="0 0 48 24.48"
      width="48"
      height="24.48"
      aria-hidden="true"
    >
      <defs>
        <mask
          id="kickoff-negative-mask"
          maskUnits="userSpaceOnUse"
          maskContentUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="48"
          height="24.48"
        >
          <rect width="48" height="24.48" fill="white" />
          <text
            x="24"
            y="17.86"
            textAnchor="middle"
            dominantBaseline="central"
            fill="black"
            fontSize="8.5"
            textLength="40"
            lengthAdjust="spacingAndGlyphs"
            style={kickoffTextStyle}
          >
            KICKOFF
          </text>
        </mask>
      </defs>
      <rect
        x="0.5"
        y="0.5"
        width="47"
        height="23.48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <text
        x="24"
        y="6.62"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        fontSize="8"
        textLength="40"
        lengthAdjust="spacingAndGlyphs"
        style={kickoffTextStyle}
      >
        BANGKOK
      </text>
      <text
        className="kickoff-highlight"
        x="24"
        y="6.62"
        textAnchor="middle"
        dominantBaseline="central"
        fill="url(#holo-pearl-highlight)"
        fontSize="8"
        textLength="40"
        lengthAdjust="spacingAndGlyphs"
        style={kickoffTextStyle}
      >
        BANGKOK
      </text>
      <rect
        className="kickoff-highlight"
        x="1"
        y="12.24"
        width="46"
        height="11.24"
        fill="url(#holo-pearl-highlight)"
      />
      <rect
        x="1"
        y="12.24"
        width="46"
        height="11.24"
        fill="currentColor"
        mask="url(#kickoff-negative-mask)"
      />
    </svg>
  );
}

const ARROW_BADGE_PATH =
  "M25 3.85a21.15 21.15 0 1 0 0 42.3a21.15 21.15 0 1 0 0-42.3ZM34.789 15.211 15.211 15.211 15.211 18.662 28.879 18.674 13.987 33.565 16.435 36.013 31.326 21.121 31.338 34.789 34.789 34.789Z";

function ArrowUpRightBadge() {
  return (
    <svg
      className="arrow-badge"
      viewBox="0 0 50 50"
      width="30"
      height="30"
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        fillRule="evenodd"
        d={ARROW_BADGE_PATH}
      />
      <path
        className="kickoff-highlight"
        fill="url(#holo-pearl-icon-highlight)"
        fillRule="evenodd"
        d={ARROW_BADGE_PATH}
      />
    </svg>
  );
}

function WorldIconPaths() {
  return (
    <>
      <circle cx="25" cy="25" r="20.4" />
      <ellipse cx="25" cy="25" rx="9.66" ry="20.4" />
      <path d="M4.6 25H45.4" />
      <path d="M8.68 12.76A36.35 36.35 0 0 0 41.32 12.76" />
      <path d="M8.68 37.24A36.35 36.35 0 0 1 41.32 37.24" />
    </>
  );
}

function WorldIcon() {
  return (
    <svg
      className="world-icon"
      viewBox="0 0 50 50"
      width="30"
      height="30"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <WorldIconPaths />
      <g className="kickoff-highlight" stroke="url(#holo-pearl-icon-highlight)">
        <WorldIconPaths />
      </g>
    </svg>
  );
}

function RuleShapes() {
  return (
    <>
      <line x1="1.5" y1="1.5" x2="100%" y2="1.5" strokeWidth="1" />
      <circle cx="1.5" cy="1.5" r="1.5" stroke="none" />
      <circle
        cx="100%"
        cy="1.5"
        r="1.5"
        stroke="none"
        transform="translate(-1.5 0)"
      />
    </>
  );
}

function TopRule() {
  return (
    <svg className="kickoff-rule" aria-hidden="true">
      <g stroke="currentColor" fill="currentColor">
        <RuleShapes />
      </g>
      <g
        className="kickoff-highlight"
        stroke="url(#holo-pearl-rule-highlight)"
        fill="url(#holo-pearl-rule-highlight)"
      >
        <RuleShapes />
      </g>
    </svg>
  );
}

function TicketActions({
  busy,
  flipped,
  onPick,
  onSample,
  onFlip,
  onExport,
  onPointerMove,
  t,
}: {
  busy: boolean;
  flipped: boolean;
  onPick: () => void;
  onSample: () => void;
  onFlip: () => void;
  onExport: () => void;
  onPointerMove: React.PointerEventHandler<HTMLButtonElement>;
  t: Translate;
}) {
  const isMobile = useMediaQuery("(max-width: 700px)");
  const [actionsOpen, setActionsOpen] = useState(false);

  const runAction = (action: () => void) => {
    setActionsOpen(false);
    action();
  };

  if (isMobile) {
    return (
      <div className="mobile-actions">
        <button
          type="button"
          className="mobile-actions-fab"
          aria-expanded={actionsOpen}
          aria-label={t("actionsLabel")}
          onClick={() => {
            track("button_click", { button: "actions_fab" });
            setActionsOpen((open) => !open);
          }}
        >
          +
        </button>
        <div
          className={`mobile-actions-popup${actionsOpen ? " open" : ""}`}
          role="dialog"
          aria-label={t("actionsLabel")}
          aria-hidden={!actionsOpen}
        >
            <button
              type="button"
              className="btn primary"
              id="pick"
              onClick={() => runAction(onPick)}
              disabled={busy}
            >
              {t("uploadTicket")}
            </button>
            <button
              type="button"
              className="btn secondary"
              id="clear"
              onClick={() => runAction(onSample)}
              disabled={busy}
            >
              {t("useSample")}
            </button>
            <button
              type="button"
              className="btn secondary"
              id="flip"
              onClick={() => runAction(onFlip)}
              disabled={busy}
              aria-pressed={flipped}
            >
              {t("flipCard")}
            </button>
            <button
              type="button"
              className="btn secondary"
              id="export"
              onClick={() => runAction(onExport)}
              disabled={busy}
            >
              {t("exportPng")}
            </button>
          </div>
      </div>
    );
  }

  return (
    <div className="tools">
      <button
        type="button"
        className="btn primary"
        id="pick"
        onClick={onPick}
        onPointerMove={onPointerMove}
        disabled={busy}
      >
        {t("uploadTicket")}
      </button>
      <button
        type="button"
        className="btn secondary"
        id="clear"
        onClick={onSample}
        onPointerMove={onPointerMove}
        disabled={busy}
      >
        {t("useSample")}
      </button>
      <button
        type="button"
        className="btn secondary"
        id="flip"
        onClick={onFlip}
        onPointerMove={onPointerMove}
        disabled={busy}
        aria-pressed={flipped}
      >
        {t("flipCard")}
      </button>
      <button
        type="button"
        className="btn secondary"
        id="export"
        onClick={onExport}
        onPointerMove={onPointerMove}
        disabled={busy}
      >
        {t("exportPng")}
      </button>
    </div>
  );
}

function luminance(hex: string) {
  const parts = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
}

/** Picks the ink (near-black or white) with the higher WCAG contrast ratio. */
function contrastInk(backgroundLuminance: number): string {
  const inkLuminance = luminance("#161616");
  const withWhite = 1.05 / (backgroundLuminance + 0.05);
  const withBlack = (backgroundLuminance + 0.05) / (inkLuminance + 0.05);
  return withBlack >= withWhite ? "#161616" : "#ffffff";
}

function loadStored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage failures (private mode / blocked)
  }
}

type StageChoice = (typeof BG_SWATCHES)[number] | string;

const NOTE_STORAGE_KEY = "card-note";
const NOTE_MAX_LENGTH = 500;
const CARD_CONTROL_SELECTOR =
  ".note-body, textarea, button, a, input, label, select";

export default function HoloTicketCard() {
  const [ticket, setTicket] = useState<TicketData>(DEFAULT_TICKET);
  const [qrSrc, setQrSrc] = useState(() => makePlaceholderQR());
  const [flipped, setFlipped] = useState(false);
  const [note, setNote] = useState(() =>
    (loadStored(NOTE_STORAGE_KEY) ?? "").slice(0, NOTE_MAX_LENGTH),
  );
  const [language, setLanguage] = useState<Language>(() =>
    loadStored("language") === "en" ? "en" : "th",
  );
  const [status, setStatus] = useState<StatusItem[]>([]);
  const t: Translate = (key, params) => translate(language, key, params);
  const [busy, setBusy] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [censorOnExport, setCensorOnExport] = useState(true);
  const [stage, setStage] = useState<StageChoice>("auto");
  const [holo, setHolo] = useState<string>(() => {
    const saved = loadStored("holo");
    if (saved === "Ocean") return "Pacific";
    if (saved?.startsWith("team:") && findTeam(saved.slice(5))) return saved;
    const preset = HOLO_SWATCHES.find((item) => item.name === saved);
    return preset ? preset.name : "Pacific";
  });
  const [team, setTeam] = useState<string>(() => {
    const saved = loadStored("cheer-team");
    return saved && findTeam(saved) ? saved : "none";
  });
  const [holoInk, setHoloInk] = useState<HoloInkChoice>(() => {
    const saved = loadStored("holo-ink");
    return saved === "black" || saved === "white" ? saved : "auto";
  });
  const [holoPosition, setHoloPosition] = useState(() => {
    const saved = loadStored("holo-position");
    const value = saved === null ? NaN : Number(saved);
    return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50;
  });
  const [noteBg, setNoteBg] = useState<string>(() => {
    const saved = loadStored("note-bg");
    if (saved === "cream" || saved === null) return "none";
    if (saved === "habor") return "harbor";
    if (saved === "brimstrone") return "brimstone";
    return findNoteArt(saved) ? saved : "none";
  });
  const [neonSize, setNeonSize] = useState(NEON_DEFAULT_SIZE);
  const [neonPosX, setNeonPosX] = useState(NEON_DEFAULT_POS_X);
  const [neonEffect, setNeonEffect] = useState<string>(NEON_DEFAULT_EFFECT);
  const [infoOpen, setInfoOpen] = useState(false);
  const [gyroEnabled, setGyroEnabled] = useState(() =>
    loadStored("gyro") === "true",
  );

  const sceneRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const keyPos = useRef({ x: 50, y: 50 });
  const gyroCalibration = useRef<OrientationCalibration>(
    createOrientationCalibration(0, 0),
  );
  const gyroLast = useRef({ beta: 0, gamma: 0 });
  const holoPositionDefault = useRef<number | null>(null);
  const holoPositionTrackRef = useRef<number | null>(null);
  const flippedRef = useRef(false);
  const tapStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragMovedRef = useRef(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const noteTrackRef = useRef<number | null>(null);
  const noteEditTrackRef = useRef<number | null>(null);

  function resizeNoteInput() {
    const input = noteRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }

  // Grow the note field with its text so the ruled wrapper can scroll in every browser.
  useLayoutEffect(() => {
    resizeNoteInput();
  }, [note]);

  useEffect(() => {
    const input = noteRef.current;
    if (!input) return;
    let lastWidth = input.clientWidth;
    let cancelled = false;
    const observer = new ResizeObserver(() => {
      const width = input.clientWidth;
      if (width === lastWidth) return;
      lastWidth = width;
      resizeNoteInput();
    });
    observer.observe(input);
    document.fonts?.ready.then(() => {
      if (!cancelled) resizeNoteInput();
    });
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    store("language", language);
  }, [language]);

  // Apply sparkle mask once.
  useEffect(() => {
    sceneRef.current?.style.setProperty("--mark", SPARKLE_MARK);
  }, []);

  // Load stored background choice.
  useEffect(() => {
    const saved = loadStored("stage");
    if (saved && BG_SWATCHES.some((color) => color === saved)) setStage(saved);
  }, []);

  // Apply background to :root.
  useEffect(() => {
    const root = document.documentElement.style;
    const keys = ["--stage", "--stage-ink", "--stage-soft", "--faint"];
    for (const k of keys) root.removeProperty(k);

    const isHex = HEX_COLOR.test(stage);
    if (isHex) {
      const dark = luminance(stage) <= 0.179;
      root.setProperty("--stage", stage);
      root.setProperty("--stage-ink", dark ? "#f1f3f2" : "#161616");
      root.setProperty("--stage-soft", dark ? "#b4bbb8" : "#4f5653");
      root.setProperty("--faint", dark ? "#8a9390" : "#7d8582");
    }
    store("stage", isHex ? stage : "auto");
  }, [stage]);

  useEffect(() => {
    const colors = getHoloColors(holo);
    const root = document.documentElement.style;
    root.setProperty("--holo-1", colors[0]);
    root.setProperty("--holo-2", colors[1]);
    root.setProperty("--holo-3", colors[2]);
    root.setProperty("--holo-4", colors[3]);
    root.setProperty("--holo-5", colors[4]);
    const averageLuminance =
      colors.reduce((sum, color) => sum + luminance(color), 0) / colors.length;
    // The holo-top block sits on the first gradient stops and the info block
    // on the last ones, so each text zone gets its own ink.
    const topLuminance = (luminance(colors[0]) + luminance(colors[1])) / 2;
    const bottomLuminance = (luminance(colors[3]) + luminance(colors[4])) / 2;
    const teamDef = holo.startsWith("team:") ? findTeam(holo.slice(5)) : undefined;
    let ink: string;
    let topInk: string;
    let bottomInk: string;
    if (holoInk === "auto" && teamDef?.ink) {
      ink = teamDef.ink === "black" ? "#161616" : "#ffffff";
      topInk = ink;
      bottomInk = ink;
    } else if (holoInk === "auto") {
      ink = contrastInk(averageLuminance);
      topInk = contrastInk(topLuminance);
      bottomInk = contrastInk(bottomLuminance);
    } else {
      ink = holoInk === "black" ? "#161616" : "#ffffff";
      topInk = ink;
      bottomInk = ink;
    }
    root.setProperty("--holo-ink", ink);
    root.setProperty("--holo-ink-top", topInk);
    root.setProperty("--holo-ink-bottom", bottomInk);
    store("holo", holo);
  }, [holo, holoInk]);

  useEffect(() => {
    store("holo-ink", holoInk);
  }, [holoInk]);

  useEffect(() => {
    store("cheer-team", team);
  }, [team]);

  useEffect(() => {
    const storedDefault = loadStored("holo-position-default");
    const storedPosition = loadStored("holo-position");
    const parsedDefault = storedDefault === null ? NaN : Number(storedDefault);
    const parsedPosition = storedPosition === null ? NaN : Number(storedPosition);
    const baseline = Number.isFinite(parsedDefault)
      ? Math.max(0, Math.min(100, parsedDefault))
      : Number.isFinite(parsedPosition)
        ? Math.max(0, Math.min(100, parsedPosition))
        : 50;

    holoPositionDefault.current = baseline;
    if (!Number.isFinite(parsedDefault)) {
      store("holo-position-default", String(baseline));
    }
    document.documentElement.style.setProperty(
      "--holo-shift",
      `${(holoPosition - baseline) * 0.25}%`,
    );
    store("holo-position", String(holoPosition));
  }, [holoPosition]);

  useEffect(() => {
    if (!gyroEnabled) return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      gyroLast.current = { beta: event.beta, gamma: event.gamma };
      applyGyroOrientation(event.beta, event.gamma);
    };

    window.addEventListener("deviceorientation", handleOrientation, true);
    return () =>
      window.removeEventListener("deviceorientation", handleOrientation, true);
  }, [gyroEnabled]);

  // Cleanup object URL and pending analytics timer on unmount.
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      if (holoPositionTrackRef.current !== null) {
        window.clearTimeout(holoPositionTrackRef.current);
      }
    };
  }, []);

  function revokeQrUrl() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }

  function showStatus(key: MessageKey, params?: TranslateParams) {
    setStatus([{ key, params }]);
  }

  function setCardPos(x: number, y: number) {
    const card = cardRef.current;
    if (!card) return;
    const cx = Math.max(0, Math.min(100, x));
    const cy = Math.max(0, Math.min(100, y));
    const max = 14;
    card.style.setProperty("--px", String(cx));
    card.style.setProperty("--py", String(cy));
    card.style.setProperty("--ry", `${((cx - 50) / 50) * max}deg`);
    card.style.setProperty("--rx", `${-((cy - 50) / 50) * max}deg`);
    const d = Math.hypot(cx - 50, cy - 50) / 70.7;
    card.style.setProperty("--pc", Math.min(1, d).toFixed(2));
    card.style.setProperty("--co", "1");
    updateKickoffShine(card, cx);
  }

  function resetCard() {
    const card = cardRef.current;
    if (!card) return;
    card.classList.remove("active");
    card.style.setProperty("--px", "50");
    card.style.setProperty("--py", "50");
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
    card.style.setProperty("--pc", "0");
    card.style.setProperty("--co", "0");
    updateKickoffShine(card, 50);
  }

  function applyGyroOrientation(
    beta: number,
    gamma: number,
  ) {
    const card = cardRef.current;
    if (!card || flippedRef.current) return;

    const orientation = mapOrientationToCard(
      { beta, gamma },
      gyroCalibration.current,
    );
    card.classList.add("active");
    card.style.setProperty("--px", orientation.px.toFixed(2));
    card.style.setProperty("--py", orientation.py.toFixed(2));
    card.style.setProperty("--ry", `${orientation.ry.toFixed(2)}deg`);
    card.style.setProperty("--rx", `${orientation.rx.toFixed(2)}deg`);
    card.style.setProperty("--pc", orientation.pc.toFixed(2));
    card.style.setProperty("--co", "1");
    updateKickoffShine(card, orientation.px);
  }

  async function toggleGyro() {
    track("button_click", { button: "phone_tilt" });
    if (gyroEnabled) {
      setGyroEnabled(false);
      store("gyro", "false");
      resetCard();
      showStatus("statusGyroDisabled");
      return;
    }

    if (!supportsDeviceOrientation()) {
      showStatus("statusOrientationUnsupported");
      return;
    }

    const permission = await requestDeviceOrientationPermission();
    if (permission !== "granted") {
      showStatus(
        permission === "denied"
          ? "statusGyroDenied"
          : "statusOrientationUnsupported",
      );
      return;
    }

    setGyroEnabled(true);
    store("gyro", "true");
    showStatus("statusGyroEnabled");
  }

  function calibrateGyro() {
    track("button_click", { button: "calibrate_center" });
    gyroCalibration.current = createOrientationCalibration(
      gyroLast.current.beta,
      gyroLast.current.gamma,
    );
    applyGyroOrientation(gyroLast.current.beta, gyroLast.current.gamma);
    showStatus("statusGyroCalibrated");
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const scene = sceneRef.current;
    const card = cardRef.current;
    if (!scene || !card || gyroEnabled || flippedRef.current) return;
    card.classList.add("active");
    const r = scene.getBoundingClientRect();
    setCardPos(
      ((e.clientX - r.left) / r.width) * 100,
      ((e.clientY - r.top) / r.height) * 100,
    );
  }

  function handleScenePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragMovedRef.current = false;
    const target = e.target as HTMLElement;
    if (target.closest(CARD_CONTROL_SELECTOR)) {
      tapStartRef.current = null;
      return;
    }
    tapStartRef.current = { x: e.clientX, y: e.clientY };
  }

  function handlePointerLeave() {
    tapStartRef.current = null;
    if (!gyroEnabled) resetCard();
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const start = tapStartRef.current;
    if (start) {
      tapStartRef.current = null;
      dragMovedRef.current =
        Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10;
    }
    if (e.pointerType !== "mouse" && !gyroEnabled) resetCard();
  }

  function toggleFlip(trackClick: boolean) {
    const next = !flippedRef.current;
    if (trackClick) track("button_click", { button: "flip_card" });
    resetCard();
    tapStartRef.current = null;
    dragMovedRef.current = false;
    flippedRef.current = next;
    setFlipped(next);
  }

  function handleSceneClick(e: React.MouseEvent<HTMLDivElement>) {
    if (dragMovedRef.current) {
      dragMovedRef.current = false;
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest(CARD_CONTROL_SELECTOR)) {
      return;
    }
    toggleFlip(true);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.closest(CARD_CONTROL_SELECTOR)) return;

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleFlip(true);
      return;
    }

    if (flippedRef.current) return;
    const step = 12;
    const map: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = map[e.key];
    if (!delta) return;
    e.preventDefault();
    keyPos.current = {
      x: Math.max(0, Math.min(100, keyPos.current.x + delta[0])),
      y: Math.max(0, Math.min(100, keyPos.current.y + delta[1])),
    };
    cardRef.current?.classList.add("active");
    setCardPos(keyPos.current.x, keyPos.current.y);
  }

  function handleNoteChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const value = e.target.value.slice(0, NOTE_MAX_LENGTH);
    setNote(value);
    store(NOTE_STORAGE_KEY, value);
    if (noteEditTrackRef.current !== null) {
      window.clearTimeout(noteEditTrackRef.current);
    }
    noteEditTrackRef.current = window.setTimeout(() => {
      noteEditTrackRef.current = null;
      track("customize_card", { setting: "note_text", value: "edited" });
    }, 1500);
  }

  function handleBlur() {
    keyPos.current = { x: 50, y: 50 };
    resetCard();
  }

  function fitTitle() {
    const h = titleRef.current;
    if (!h) return;
    const measure = document.createElement("span");
    measure.style.cssText =
      "position:absolute;visibility:hidden;white-space:nowrap;font-size:100px;left:0;top:0";
    measure.textContent = h.textContent || "";
    measure.lang = "en";
    h.appendChild(measure);
    const w = measure.offsetWidth;
    h.removeChild(measure);
    const avail = h.clientWidth;
    if (!w || !avail) return;
    const size = Math.min(44, ((100 * avail) / w) * 0.98);
    h.style.setProperty("--ts", `${(size >= 24 ? size : 24).toFixed(1)}px`);
  }

  useEffect(() => {
    fitTitle();
    const el = titleRef.current;
    if (!el) return;
    let lastW = 0;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      if (w !== lastW) {
        lastW = w;
        fitTitle();
      }
    });
    ro.observe(el);

    const onFontsDone = () => fitTitle();
    document.fonts?.ready.then(fitTitle).catch(() => {});
    document.fonts?.addEventListener("loadingdone", onFontsDone);

    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener("loadingdone", onFontsDone);
    };
  }, [ticket.title]);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    const syncNotches = () => {
      const face = card.querySelector<HTMLElement>(".face-front");
      const backFace = card.querySelector<HTMLElement>(".face-back");
      const holo = card.querySelector<HTMLElement>(".holo");
      const qrrow = card.querySelector<HTMLElement>(".qrrow");
      const ids = card.querySelector<HTMLElement>(".ids");
      const ticketType = card.querySelector<HTMLElement>(".info .s3");
      const info = card.querySelector<HTMLElement>(".info");
      if (!face || !holo || !qrrow || !ids || !ticketType || !info) return;

      const idsBottom =
        holo.offsetTop + qrrow.offsetTop + ids.offsetTop + ids.offsetHeight;
      const ticketTypeTop =
        holo.offsetTop + info.offsetTop + ticketType.offsetTop;
      const notchY = (idsBottom + ticketTypeTop) / 2;
      const perforationTop = notchY - (holo.offsetTop + info.offsetTop);
      const perforation = info.querySelector<HTMLElement>(".p2");

      face.style.setProperty("--notch-y", `${notchY}px`);
      backFace?.style.setProperty("--notch-y", `${notchY}px`);
      if (perforation) perforation.style.top = `${perforationTop}px`;
    };

    syncNotches();
    const observer = new ResizeObserver(syncNotches);
    card.querySelectorAll(".head, .holo, .qrrow, .ids, .info, .info .s3").forEach((el) =>
      observer.observe(el),
    );
    document.fonts?.ready.then(syncNotches).catch(() => {});

    return () => observer.disconnect();
  }, [ticket]);

  async function processTicket(file: File) {
    if (busy) return;
    setBusy(true);
    try {
      showStatus("statusCroppingQr");
      const bmp = await createImageBitmap(file);
      const messages: StatusItem[] = [];

      const qrBlob = await cropQrFromImage(bmp);
      if (qrBlob) {
        revokeQrUrl();
        const nextUrl = URL.createObjectURL(qrBlob);
        objectUrlRef.current = nextUrl;
        setQrSrc(nextUrl);
        messages.push({ key: "statusQrCropped" });
      } else {
        messages.push({ key: "statusQrNotFound" });
      }

      setStatus([...messages, { key: "statusReadingText" }]);
      try {
        const result = await readTicketFields(bmp);
        if ("fields" in result) {
          console.log("[holo-card] OCR text:", result.text);
          console.log("[holo-card] OCR fields:", result.fields);
          setTicket({ ...EMPTY_TICKET, ...result.fields });
          const count = Object.keys(result.fields).length;
          messages.push({ key: "statusFieldsRead", params: { count } });
        } else {
          messages.push({ key: "statusOcrFailed" });
        }
      } catch (e) {
        const code = (e as { code?: string } | null)?.code;
        console.error("[holo-card] OCR failed:", e);
        messages.push({
          key: code === "not_granted" ? "statusOcrSkipped" : "statusOcrRetry",
        });
      }

      setStatus(messages);
    } catch {
      showStatus("statusImageOpenFailed");
    } finally {
      setBusy(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f || !f.type.startsWith("image/")) return;
    void processTicket(f);
  }

  function handlePick() {
    track("button_click", { button: "upload_ticket" });
    fileRef.current?.click();
  }

  function handleUseSample() {
    track("button_click", { button: "use_sample" });
    revokeQrUrl();
    setQrSrc(makePlaceholderQR());
    setTicket(DEFAULT_TICKET);
    setStatus([]);
    if (fileRef.current) fileRef.current.value = "";
  }

  function openExportDialog() {
    track("button_click", { button: "export_png" });
    setCensorOnExport(true);
    setExportDialogOpen(true);
  }

  function closeExportDialog() {
    setExportDialogOpen(false);
  }

  async function handleExport(censor: boolean) {
    if (busy) return;
    setExportDialogOpen(false);
    const card = cardRef.current;
    const scene = sceneRef.current;
    const front = card?.querySelector<HTMLElement>(".face-front");
    const back = card?.querySelector<HTMLElement>(".face-back");
    if (!card || !scene || !front || !back) return;

    setBusy(true);
    showStatus("statusExportStarted");
    let sheet: HTMLElement | null = null;
    try {
      await document.fonts?.ready;
      const { toBlob } = await import("html-to-image");
      sheet = createExportSheet({ front, back, card, scene, note });
      document.body.appendChild(sheet);
      fitExportNote(sheet);
      const blob = await toBlob(sheet, {
        pixelRatio: 2,
        cacheBust: true,
        ...(censor ? { onCloneNode: censorSensitiveContent } : {}),
      });
      if (!blob) throw new Error("PNG export failed");

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const name = ticket.title
        .trim()
        .replace(/[^a-zA-Z0-9ก-๙]+/gi, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase();
      link.href = url;
      link.download = `${name || "holo-ticket"}-card.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showStatus("statusExportSuccess");
      track("export_card", { format: "png", censor });
    } catch (error) {
      console.error("[holo-card] PNG export failed:", error);
      showStatus("statusExportFailed");
    } finally {
      sheet?.remove();
      setBusy(false);
    }
  }

  function handleButtonPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const b = e.currentTarget;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--mx", `${e.clientX - r.left}px`);
    b.style.setProperty("--my", `${e.clientY - r.top}px`);
  }

  function handleStageChange(value: string) {
    setStage(value);
    const allowed = BG_SWATCHES.includes(
      value as (typeof BG_SWATCHES)[number],
    );
    track("customize_card", {
      setting: "background",
      value: allowed ? value : "custom",
    });
  }

  function handleHoloChange(value: string) {
    if (value === "by-team") {
      if (team === "none") return;
      value = `team:${team}`;
    }
    setHolo(value);
    const teamId = value.startsWith("team:") ? value.slice(5) : null;
    const allowed =
      HOLO_SWATCHES.some((preset) => preset.name === value) ||
      (teamId !== null && findTeam(teamId) !== undefined);
    track("customize_card", {
      setting: "holo_color",
      value: allowed ? value : "custom",
    });
  }

  function handleTeamChange(value: string) {
    const next = value === "none" || findTeam(value) ? value : "none";
    const byTeam = holo.startsWith("team:");
    setTeam(next);
    if (byTeam) {
      handleHoloChange(next === "none" ? "Pacific" : `team:${next}`);
    }
    track("customize_card", { setting: "cheer_team", value: next });
  }

  function handleHoloInkChange(value: HoloInkChoice) {
    setHoloInk(value);
    track("customize_card", { setting: "holo_ink", value });
  }

  function handleHoloPositionChange(value: number) {
    setHoloPosition(value);
    if (holoPositionTrackRef.current !== null) {
      window.clearTimeout(holoPositionTrackRef.current);
    }
    holoPositionTrackRef.current = window.setTimeout(() => {
      holoPositionTrackRef.current = null;
      track("customize_card", { setting: "color_position", value });
    }, 400);
  }

  function handleHoloPositionReset() {
    if (holoPositionTrackRef.current !== null) {
      window.clearTimeout(holoPositionTrackRef.current);
      holoPositionTrackRef.current = null;
    }
    const value = holoPositionDefault.current ?? 50;
    setHoloPosition(value);
    track("button_click", { button: "reset_position" });
    track("customize_card", { setting: "color_position", value });
  }

  function handleNoteBgChange(value: string) {
    const next = value === "none" || findNoteArt(value) ? value : "none";
    setNoteBg(next);
    store("note-bg", next);
    track("customize_card", { setting: "note_background", value: next });
    if (artTimerRef.current !== null) {
      window.clearTimeout(artTimerRef.current);
      artTimerRef.current = null;
    }
    const nextArt = findNoteArt(next);
    if (nextArt) {
      lastArtRef.current = nextArt;
      setShownArt(nextArt);
      setArtVisible(true);
      return;
    }
    setArtVisible(false);
    if (!lastArtRef.current) return;
    artTimerRef.current = window.setTimeout(() => {
      setShownArt(null);
      lastArtRef.current = null;
      artTimerRef.current = null;
    }, 150);
  }

  function trackNoteSettingDebounced(setting: string, value: number) {
    if (noteTrackRef.current !== null) {
      window.clearTimeout(noteTrackRef.current);
    }
    noteTrackRef.current = window.setTimeout(() => {
      noteTrackRef.current = null;
      track("customize_card", { setting, value });
    }, 400);
  }

  function handleNeonSizeChange(value: number) {
    setNeonSize(value);
    trackNoteSettingDebounced("artwork_size", value);
  }

  function handleNeonPosXChange(value: number) {
    setNeonPosX(value);
    trackNoteSettingDebounced("artwork_position", value);
  }

  function handleNeonEffectChange(value: string) {
    setNeonEffect(value);
    track("customize_card", { setting: "note_effect", value });
  }

  function handleNeonSizeReset() {
    setNeonSize(NEON_DEFAULT_SIZE);
    track("button_click", { button: "reset_artwork_size" });
    track("customize_card", { setting: "artwork_size", value: NEON_DEFAULT_SIZE });
  }

  function handleNeonPosXReset() {
    setNeonPosX(NEON_DEFAULT_POS_X);
    track("button_click", { button: "reset_artwork_position" });
    track("customize_card", { setting: "artwork_position", value: NEON_DEFAULT_POS_X });
  }

  function handleTicketFieldChange(key: keyof TicketData, value: string) {
    setTicket((prev) => ({ ...prev, [key]: value }));
  }

  const currentArt = findNoteArt(noteBg);
  const cheerTeam = team !== "none" ? findTeam(team) : undefined;
  const neonEffectDef =
    NEON_EFFECTS.find((effect) => effect.value === neonEffect) ?? NEON_EFFECTS[0];

  // Keep the artwork mounted briefly while it fades out after "none" is picked.
  const lastArtRef = useRef<NoteArtOption | null>(currentArt ?? null);
  const artTimerRef = useRef<number | null>(null);
  const [shownArt, setShownArt] = useState<NoteArtOption | null>(currentArt ?? null);
  const [artVisible, setArtVisible] = useState(Boolean(currentArt));

  function handleLanguageChange(value: Language) {
    setLanguage(value);
    track("button_click", { button: "language_toggle" });
  }

  return (
    <>
      <OptionsPanel
        stage={stage}
        onStageChange={handleStageChange}
        holo={holo}
        onHoloChange={handleHoloChange}
        holoInk={holoInk}
        onHoloInkChange={handleHoloInkChange}
        holoPosition={holoPosition}
        onHoloPositionChange={handleHoloPositionChange}
        onHoloPositionReset={handleHoloPositionReset}
        noteBg={noteBg}
        onNoteBgChange={handleNoteBgChange}
        neonSize={neonSize}
        onNeonSizeChange={handleNeonSizeChange}
        onNeonSizeReset={handleNeonSizeReset}
        neonPosX={neonPosX}
        onNeonPosXChange={handleNeonPosXChange}
        onNeonPosXReset={handleNeonPosXReset}
        neonEffect={neonEffect}
        onNeonEffectChange={handleNeonEffectChange}
        gyroEnabled={gyroEnabled}
        onGyroToggle={() => void toggleGyro()}
        onGyroCalibrate={calibrateGyro}
        ticket={ticket}
        onTicketFieldChange={handleTicketFieldChange}
        team={team}
        onTeamChange={handleTeamChange}
        language={language}
        onLanguageChange={handleLanguageChange}
        t={t}
      />

      <div
        className="scene"
        ref={sceneRef}
        onPointerDown={handleScenePointerDown}
        onPointerEnter={handlePointerMove}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        onPointerUp={handlePointerUp}
        onClick={handleSceneClick}
      >
        <div
          className={flipped ? "card is-flipped" : "card"}
          id="card"
          ref={cardRef}
          tabIndex={0}
          role="group"
          aria-label={flipped ? t("cardBackAriaLabel") : t("cardAriaLabel")}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
        >
          <div className="card-flipper">
          <div
            className="face face-front"
            lang="en"
            aria-hidden={flipped}
            inert={flipped}
          >
            <div className="head">
              <div className="brand">
                <i />
                <span className="pearl" data-f="brand">
                  {ticket.brand}
                </span>
              </div>
              <h1 data-f="title" ref={titleRef}>
                {ticket.title}
              </h1>
              <div className="date pearl" data-f="date">
                {ticket.date}
              </div>
              <div className="meta">
                <span className="pearl" data-f="venue">
                  {ticket.venue}
                </span>
                <span className="tag pearl" data-f="age">
                  {ticket.age}
                </span>
              </div>
            </div>

            <div className="holo">
                      <div className="qrrow">
                <div className="holo-top" aria-hidden="true">
                  <HoloGradientDefs />
                  <KickoffMark />
                  <TopRule />
                  <div className="holo-marks">
                    <ArrowUpRightBadge />
                    <WorldIcon />
                  </div>
                </div>
                <div className="qr">
                  <img id="qr" alt={t("qrCodeAlt")} src={qrSrc} />
                </div>
                <dl className="ids cells">
                  <div className="r">
                    <dt>Entrant code</dt>
                    <dd data-f="entrant">{ticket.entrant}</dd>
                  </div>
                  <div className="l bl">
                    <dt>Order no.</dt>
                    <dd data-f="order">{ticket.order}</dd>
                  </div>
                </dl>
              </div>

              <dl className="info cells">
                <div className="perf p2" aria-hidden="true" />
                <div className="s3 r">
                  <dt>Ticket type</dt>
                  <dd data-f="type">{ticket.type}</dd>
                </div>
                <div className="s3 l bl">
                  <dt>Price (THB)</dt>
                  <dd data-f="price">{ticket.price}</dd>
                </div>
                <div className="s2">
                  <dt>Zone</dt>
                  <dd data-f="zone">{ticket.zone}</dd>
                </div>
                <div className="s2 bl">
                  <dt>Section</dt>
                  <dd data-f="section">{ticket.section}</dd>
                </div>
                <div className="s2 bl">
                  <dt>Seat</dt>
                  <dd data-f="seat">{ticket.seat}</dd>
                </div>
              </dl>
            </div>

            <div className="sparkle" />
            <div className="glare" />
          </div>

          <div
            className="face face-back"
            lang={language}
            aria-hidden={!flipped}
            inert={!flipped}
          >
            <div className="note-paper">
              {shownArt && (
                <img
                  key={shownArt.value}
                  src={shownArt.image}
                  alt=""
                  aria-hidden="true"
                  className="note-neon-img"
                  style={{
                    height: `${neonSize}%`,
                    transform: `translateX(${neonPosX}%)`,
                    filter: neonEffectDef.filter,
                    opacity: artVisible ? neonEffectDef.opacity : 0,
                    transition: "opacity 150ms ease-out",
                  }}
                />
              )}
              <div className="note-head">
                <i className="note-dot" aria-hidden="true" />
                <span>{t("noteKicker")}</span>
              </div>
              {cheerTeam && (
                <div className="note-cheer" lang="en">
                  <i className="note-dot" aria-hidden="true" />
                  <span>CHEERING FOR · {cheerTeam.name}</span>
                </div>
              )}
              <div className="note-rule" aria-hidden="true" />
              <label className="sr" htmlFor="card-note">
                {t("noteLabel")}
              </label>
              <div className="note-body">
                <textarea
                  id="card-note"
                  ref={noteRef}
                  className="note-input"
                  rows={1}
                  value={note}
                  onChange={handleNoteChange}
                  placeholder={t("notePlaceholder")}
                  maxLength={NOTE_MAX_LENGTH}
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
              <div className="note-foot">
                <span className="note-count" aria-hidden="true">
                  {note.length}/{NOTE_MAX_LENGTH}
                </span>
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>

      <div className="page-footer">
        <TicketActions
          busy={busy}
          flipped={flipped}
          onPick={handlePick}
          onSample={handleUseSample}
          onFlip={() => toggleFlip(true)}
          onExport={openExportDialog}
          onPointerMove={handleButtonPointerMove}
          t={t}
        />
        <input
          ref={fileRef}
          className="sr"
          type="file"
          id="file"
          accept="image/*"
          tabIndex={-1}
          aria-label={t("ticketImageLabel")}
          onChange={handleFileChange}
        />
        <StatusMessage items={status} t={t} />
        <div className="footer-meta">
          <p className="note">
            {t("footerNote")}{" "}
            <span className="security-note">{t("securityNote")}</span>
          </p>
          <p className="credit">
            {t("creditBy")}{" "}
            <a
              className="credit-link"
              href="https://github.com/OranWiriya/holo-card"
              data-label="Oran Wiriya"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="credit-link-label">Oran Wiriya</span>
            </a>
            <span className="riot-disclaimer">{t("riotDisclaimer")}</span>
          </p>
        </div>
      </div>

      <div className="mobile-info">
        <button
          type="button"
          className="mobile-info-fab"
          aria-expanded={infoOpen}
          aria-label={t("infoButtonLabel")}
          onClick={() => {
            track("button_click", { button: "info_fab" });
            setInfoOpen((open) => !open);
          }}
        >
          i
        </button>
        <div
          className={`mobile-info-popup${infoOpen ? " open" : ""}`}
          role="dialog"
          aria-label={t("infoButtonLabel")}
          aria-hidden={!infoOpen}
        >
            <button
              type="button"
              className="mobile-info-close"
              aria-label={t("closeOptions")}
              onClick={() => setInfoOpen(false)}
            >
              ×
            </button>
            <p>
              {t("footerNote")}{" "}
              <span className="security-note">{t("securityNote")}</span>
            </p>
            <p>
              {t("creditBy")}{" "}
              <a
                className="credit-link"
                href="https://github.com/OranWiriya/holo-card"
                data-label="Oran Wiriya"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="credit-link-label">Oran Wiriya</span>
              </a>
            </p>
            <p className="mobile-info-disclaimer">{t("riotDisclaimer")}</p>
          </div>
      </div>

      {exportDialogOpen && (
        <div
          className="export-dialog-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeExportDialog();
          }}
        >
          <div
            className="export-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-dialog-title"
            aria-describedby="export-dialog-description"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                closeExportDialog();
              }
            }}
          >
            <h2 id="export-dialog-title">{t("exportDialogTitle")}</h2>
            <p id="export-dialog-description">
              {t("exportDialogDescription")}
            </p>
            <label className="export-blur-option">
              <input
                type="checkbox"
                checked={censorOnExport}
                onChange={(event) =>
                  setCensorOnExport(event.currentTarget.checked)
                }
                autoFocus
              />
              <span>{t("exportCensorSensitive")}</span>
            </label>
            <div className="export-dialog-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={closeExportDialog}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => void handleExport(censorOnExport)}
              >
                {t("exportPng")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
