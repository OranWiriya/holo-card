import { useEffect, useRef, useState } from "react";
import {
  SettingsSelect,
  type SettingsSelectOption,
} from "./SettingsSelect";
import {
  BG_SWATCHES,
  HOLO_INK_CHOICES,
  HOLO_SWATCHES,
  type HoloInkChoice,
} from "../lib/holoTheme";
import { useMediaQuery } from "../lib/useMediaQuery";
import { track } from "../lib/analytics";
import {
  NOTE_ART_EFFECTS as NEON_EFFECTS,
  NOTE_ART_OPTIONS,
} from "../lib/noteArt";
import { TICKET_KEYS, type TicketData } from "../lib/ticket";
import { TEAMS, findTeam, type Team } from "../lib/teams";
import type {
  Language,
  MessageKey,
  Translate,
} from "../lib/i18n";

/** At or below this width the panel becomes a right-side drawer. */
const DRAWER_QUERY = "(max-width: 700px)";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

const BG_COLOR_LABEL_KEYS: Record<string, MessageKey> = {
  auto: "bgAuto",
  "#e8ecea": "bgMist",
  "#101214": "bgMidnight",
  "#b9fae1": "bgMint",
  "#f4dcdb": "bgRose",
  "#a0a2c6": "bgLavender",
  "#009de0": "bgOcean",
  "#a5f834": "bgLime",
};

const INK_LABEL_KEYS: Record<HoloInkChoice, MessageKey> = {
  auto: "inkAuto",
  black: "inkBlack",
  white: "inkWhite",
};

const TICKET_FIELD_LABEL_KEYS: Record<keyof TicketData, MessageKey> = {
  brand: "ticketBrand",
  title: "ticketTitle",
  date: "ticketDate",
  venue: "ticketVenue",
  age: "ticketAge",
  count: "ticketCount",
  entrant: "ticketEntrant",
  order: "ticketOrder",
  type: "ticketType",
  price: "ticketPrice",
  zone: "ticketZone",
  section: "ticketSection",
  seat: "ticketSeat",
};

const NEON_EFFECT_PREVIEWS: Record<string, string> = {
  default: "#f7f4ec",
  silhouette: "#161616",
  inverted: "linear-gradient(135deg, #161616 50%, #f7f4ec 50%)",
  sepia: "#8d7149",
  hue: "linear-gradient(135deg, #7dd3fc, #c084fc)",
  mono: "linear-gradient(135deg, #9ca3af, #161616)",
};

type PanelStatus = "closed" | "open" | "closing";

/* ---------- pure helpers: data in, data out ---------- */

function initialPanelStatus(): PanelStatus {
  return window.matchMedia(DRAWER_QUERY).matches ? "closed" : "open";
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function togglePanelStatus(
  status: PanelStatus,
  reducedMotion: boolean,
): PanelStatus {
  if (status === "closed") return "open";
  if (status === "closing") return status;
  return reducedMotion ? "closed" : "closing";
}

function closePanelStatus(
  status: PanelStatus,
  reducedMotion: boolean,
): PanelStatus {
  if (status !== "open") return status;
  return reducedMotion ? "closed" : "closing";
}

function settlePanelStatus(status: PanelStatus): PanelStatus {
  return status === "closing" ? "closed" : status;
}

function buildBgSelectOptions(t: Translate): SettingsSelectOption[] {
  return BG_SWATCHES.map((color) => {
    const labelKey = BG_COLOR_LABEL_KEYS[color];
    const label = labelKey ? t(labelKey) : color;
    return {
      value: color,
      label: color === "auto" ? label : `${label} (${color})`,
      preview:
        color === "auto"
          ? "linear-gradient(135deg, #e8ecea 50%, #101214 50%)"
          : color,
    };
  });
}

function buildHoloSelectOptions(
  team: Team | undefined,
  colorByTeamLabel: string,
): SettingsSelectOption[] {
  const options: SettingsSelectOption[] = HOLO_SWATCHES.map((preset) => ({
    value: preset.name,
    label: preset.name,
    preview: `linear-gradient(135deg, ${preset.colors.join(", ")})`,
  }));
  options.push({
    value: "by-team",
    label: colorByTeamLabel,
    preview: team
      ? `linear-gradient(135deg, ${team.colors.join(", ")})`
      : "transparent",
  });
  return options;
}

/* ---------- pure view: props in, JSX out ---------- */

export type OptionsPanelProps = {
  stage: string;
  onStageChange: (value: string) => void;
  holo: string;
  onHoloChange: (value: string) => void;
  holoInk: HoloInkChoice;
  onHoloInkChange: (value: HoloInkChoice) => void;
  holoPosition: number;
  onHoloPositionChange: (value: number) => void;
  onHoloPositionReset: () => void;
  noteBg: string;
  onNoteBgChange: (value: string) => void;
  neonSize: number;
  onNeonSizeChange: (value: number) => void;
  onNeonSizeReset: () => void;
  neonPosX: number;
  onNeonPosXChange: (value: number) => void;
  onNeonPosXReset: () => void;
  neonEffect: string;
  onNeonEffectChange: (value: string) => void;
  gyroEnabled: boolean;
  onGyroToggle: () => void;
  onGyroCalibrate: () => void;
  ticket: TicketData;
  onTicketFieldChange: (key: keyof TicketData, value: string) => void;
  team: string;
  onTeamChange: (value: string) => void;
  language: Language;
  onLanguageChange: (value: Language) => void;
  t: Translate;
};

/** Renders the option fields only; owns no state. */
function OptionsFields({
  stage,
  onStageChange,
  holo,
  onHoloChange,
  holoInk,
  onHoloInkChange,
  holoPosition,
  onHoloPositionChange,
  onHoloPositionReset,
  noteBg,
  onNoteBgChange,
  neonSize,
  onNeonSizeChange,
  onNeonSizeReset,
  neonPosX,
  onNeonPosXChange,
  onNeonPosXReset,
  neonEffect,
  onNeonEffectChange,
  gyroEnabled,
  onGyroToggle,
  onGyroCalibrate,
  ticket,
  onTicketFieldChange,
  team,
  onTeamChange,
  t,
  showDividers = false,
}: OptionsPanelProps & { showDividers?: boolean }) {
  const bgSelectOptions = buildBgSelectOptions(t);
  const cheerTeam = team !== "none" ? findTeam(team) : undefined;
  const holoSelectOptions = buildHoloSelectOptions(cheerTeam, t("colorByTeam"));
  const holoSelectValue = holo.startsWith("team:") ? "by-team" : holo;
  const noteBgSelectOptions: SettingsSelectOption[] = [
    { value: "none", label: t("noteBgCream"), preview: "transparent" },
    ...NOTE_ART_OPTIONS.map((art) => ({
      value: art.value,
      label: art.label,
      preview: `url("${art.image}") center/cover no-repeat`,
    })),
  ];
  const neonEffectSelectOptions = NEON_EFFECTS.map((effect) => ({
    value: effect.value,
    label: t(effect.labelKey),
    preview: NEON_EFFECT_PREVIEWS[effect.value] ?? "transparent",
  }));
  const teamSelectOptions: SettingsSelectOption[] = [
    { value: "none", label: t("teamNone"), preview: "transparent" },
    ...TEAMS.map((team) => ({
      value: team.id,
      label: team.name,
      preview: `linear-gradient(135deg, ${team.colors.join(", ")})`,
      group: team.group,
    })),
  ];

  return (
    <>
      <div>
        <SettingsSelect
          id="bg-select"
          label={t("backgroundColor")}
          value={stage}
          options={bgSelectOptions}
          onChange={onStageChange}
        />
      </div>
      {showDividers && (
        <div className="opts-drawer-divider" aria-hidden="true" />
      )}
      <div>
        <SettingsSelect
          id="holo-select"
          label={t("holoColor")}
          value={holoSelectValue}
          options={holoSelectOptions}
          onChange={onHoloChange}
        />
        <div className="holo-ink-control">
          <span className="opt-label" id="holo-ink-label">
            {t("holoInkColor")}
          </span>
          <div
            className="holo-ink-options"
            role="group"
            aria-labelledby="holo-ink-label"
          >
            {HOLO_INK_CHOICES.map((choice) => (
              <button
                key={choice}
                type="button"
                className="holo-ink-choice"
                aria-pressed={holoInk === choice}
                onClick={() => onHoloInkChange(choice)}
              >
                <span
                  className={`holo-ink-swatch ${choice}`}
                  aria-hidden="true"
                />
                {t(INK_LABEL_KEYS[choice])}
              </button>
            ))}
          </div>
        </div>
        <div className="holo-position-control">
          <span className="holo-position-label">
            <label htmlFor="holo-position">{t("colorPosition")}</label>
            <output htmlFor="holo-position">{holoPosition}%</output>
          </span>
          <input
            type="range"
            id="holo-position"
            min="0"
            max="100"
            value={holoPosition}
            aria-label={t("colorPositionAria")}
            onChange={(e) => onHoloPositionChange(Number(e.currentTarget.value))}
          />
          <button
            type="button"
            className="holo-position-reset"
            onClick={onHoloPositionReset}
          >
            {t("resetPosition")}
          </button>
        </div>
      </div>
      {showDividers && (
        <div className="opts-drawer-divider" aria-hidden="true" />
      )}
      <div>
        <SettingsSelect
          id="team-select"
          label={t("cheerTeam")}
          value={team}
          options={teamSelectOptions}
          onChange={onTeamChange}
        />
      </div>
      {showDividers && (
        <div className="opts-drawer-divider" aria-hidden="true" />
      )}
      <div>
        <SettingsSelect
          id="note-bg-select"
          label={t("noteBackground")}
          value={noteBg}
          options={noteBgSelectOptions}
          onChange={onNoteBgChange}
        />
        {noteBg !== "none" && (
          <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
            <div className="holo-position-control">
              <span className="holo-position-label">
                <label htmlFor="neon-size">{t("neonSize")}</label>
                <output htmlFor="neon-size">{neonSize}%</output>
              </span>
              <input
                type="range"
                id="neon-size"
                min="40"
                max="160"
                value={neonSize}
                aria-label={t("neonSize")}
                onChange={(e) => onNeonSizeChange(Number(e.currentTarget.value))}
              />
              <button
                type="button"
                className="holo-position-reset"
                onClick={onNeonSizeReset}
              >
                {t("resetPosition")}
              </button>
            </div>
            <div className="holo-position-control">
              <span className="holo-position-label">
                <label htmlFor="neon-pos-x">{t("neonPosX")}</label>
                <output htmlFor="neon-pos-x">{neonPosX}%</output>
              </span>
              <input
                type="range"
                id="neon-pos-x"
                min="-200"
                max="200"
                value={neonPosX}
                aria-label={t("neonPosX")}
                onChange={(e) => onNeonPosXChange(Number(e.currentTarget.value))}
              />
              <button
                type="button"
                className="holo-position-reset"
                onClick={onNeonPosXReset}
              >
                {t("resetPosition")}
              </button>
            </div>
            <SettingsSelect
              id="neon-effect-select"
              label={t("neonEffect")}
              value={neonEffect}
              options={neonEffectSelectOptions}
              onChange={onNeonEffectChange}
            />
          </div>
        )}
      </div>
      {showDividers && (
        <div className="opts-drawer-divider" aria-hidden="true" />
      )}
      <div>
        <span className="opt-label">{t("phoneTilt")}</span>
        <label className="gyro-toggle">
          <input
            type="checkbox"
            checked={gyroEnabled}
            onChange={onGyroToggle}
          />
          <span className="gyro-switch" aria-hidden="true" />
          <span>{gyroEnabled ? t("on") : t("off")}</span>
        </label>
        {gyroEnabled && (
          <button
            type="button"
            className="gyro-calibrate"
            onClick={onGyroCalibrate}
          >
            {t("calibrateCenter")}
          </button>
        )}
      </div>
      {showDividers && (
        <div className="opts-drawer-divider" aria-hidden="true" />
      )}
      <div>
        <span className="opt-label">{t("editTicketInfo")}</span>
        <div className="ticket-edit-grid">
          {TICKET_KEYS.map((key) => (
            <label key={key} className="ticket-field">
              <span className="ticket-field-label">
                {t(TICKET_FIELD_LABEL_KEYS[key])}
              </span>
              <input
                type="text"
                className="ticket-field-input"
                value={ticket[key]}
                onChange={(e) =>
                  onTicketFieldChange(key, e.currentTarget.value)
                }
              />
            </label>
          ))}
        </div>
      </div>
    </>
  );
}

function LanguageToggle({
  language,
  onLanguageChange,
  t,
  className,
}: {
  language: Language;
  onLanguageChange: (value: Language) => void;
  t: Translate;
  className?: string;
}) {
  const nextLanguage: Language = language === "th" ? "en" : "th";
  const label = t(
    nextLanguage === "en" ? "switchToEnglish" : "switchToThai",
  );
  return (
    <button
      type="button"
      className={`language-toggle${className ? ` ${className}` : ""}`}
      aria-label={label}
      title={label}
      lang={nextLanguage}
      onClick={() => onLanguageChange(nextLanguage)}
    >
      {nextLanguage.toUpperCase()}
    </button>
  );
}

/* ---------- shell: only owns which shape is open ---------- */

/**
 * Desktop (> 700px): "ตัวเลือก" button with a dropdown underneath.
 * ≤ 700px: gear button that opens a right-side drawer with its own scroll.
 * Every option value lives in the parent and arrives through props.
 */
export default function OptionsPanel(props: OptionsPanelProps) {
  const { language, onLanguageChange, t } = props;
  const isDrawer = useMediaQuery(DRAWER_QUERY);
  const [status, setStatus] = useState<PanelStatus>(initialPanelStatus);
  const fabRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  const isClosing = status === "closing";
  const isVisible = status !== "closed";

  function togglePanel() {
    track("button_click", { button: "options" });
    const reducedMotion = prefersReducedMotion();
    setStatus((current) => togglePanelStatus(current, reducedMotion));
  }

  function requestClose() {
    const reducedMotion = prefersReducedMotion();
    setStatus((current) => closePanelStatus(current, reducedMotion));
  }

  function finishClosing(
    event: React.AnimationEvent<HTMLElement>,
    animationName: string,
  ) {
    if (event.target !== event.currentTarget) return;
    if (event.animationName !== animationName) return;
    setStatus(settlePanelStatus);
  }

  // Drawer only: lock page scroll, close on Escape, and keep Tab inside the drawer.
  useEffect(() => {
    if (!isDrawer || status === "closed") return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        const reducedMotion = prefersReducedMotion();
        setStatus((current) => closePanelStatus(current, reducedMotion));
        return;
      }
      if (event.key !== "Tab") return;

      const drawer = drawerRef.current;
      if (!drawer) return;
      const focusable = Array.from(
        drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && drawer.contains(active);

      if (event.shiftKey && (!inside || active === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!inside || active === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDrawer, status]);

  // Drawer only: focus the close button on open, return focus to the gear on close.
  useEffect(() => {
    if (!isDrawer) {
      restoreFocus.current = false;
      return;
    }
    if (status === "open") {
      restoreFocus.current = true;
      closeRef.current?.focus({ preventScroll: true });
      return;
    }
    if (status === "closed" && restoreFocus.current) {
      restoreFocus.current = false;
      fabRef.current?.focus({ preventScroll: true });
    }
  }, [isDrawer, status]);

  if (isDrawer) {
    return (
      <>
        <LanguageToggle
          language={language}
          onLanguageChange={onLanguageChange}
          t={t}
          className="opts-language-fab"
        />
        <button
          ref={fabRef}
          type="button"
          className="opts-fab"
          aria-label={t("options")}
          aria-haspopup="dialog"
          aria-expanded={status === "open"}
          aria-controls="opts-drawer"
          onClick={togglePanel}
        >
          <span aria-hidden="true">⚙</span>
        </button>
        {isVisible && (
          <>
            <div
              className={`opts-backdrop${isClosing ? " is-closing" : ""}`}
              aria-hidden="true"
              onClick={requestClose}
            />
            <aside
              ref={drawerRef}
              className={`opts-drawer${isClosing ? " is-closing" : ""}`}
              id="opts-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="opts-drawer-title"
              onAnimationEnd={(event) => finishClosing(event, "drawer-out")}
            >
              <div className="opts-drawer-head">
                <span id="opts-drawer-title">{t("options")}</span>
                <button
                  ref={closeRef}
                  type="button"
                  className="opts-drawer-close"
                  aria-label={t("closeOptions")}
                  onClick={requestClose}
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </div>
              <div className="opts-drawer-body">
                <OptionsFields {...props} showDividers />
              </div>
            </aside>
          </>
        )}
      </>
    );
  }

  return (
    <div className="opts" id="opts">
      <div className="opts-actions">
        <LanguageToggle
          language={language}
          onLanguageChange={onLanguageChange}
          t={t}
        />
        <button
          type="button"
          className="opts-toggle"
          aria-expanded={status === "open"}
          aria-controls="opts-body"
          onClick={togglePanel}
        >
          <span className="opts-label">{t("options")}</span>
        </button>
      </div>
      {isVisible && (
        <div
          className={`opts-body${isClosing ? " is-closing" : ""}`}
          id="opts-body"
          onAnimationEnd={(event) => finishClosing(event, "dropdown-out")}
        >
          <OptionsFields {...props} />
        </div>
      )}
    </div>
  );
}
