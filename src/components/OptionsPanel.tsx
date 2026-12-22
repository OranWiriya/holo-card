import { useEffect, useRef, useState } from "react";
import {
  SettingsSelect,
  type SettingsSelectOption,
} from "./SettingsSelect";
import {
  BG_COLOR_NAMES,
  BG_SWATCHES,
  HEX_COLOR,
  HOLO_INK_CHOICES,
  HOLO_SWATCHES,
  getHoloColors,
  type HoloInkChoice,
} from "../lib/holoTheme";
import { useMediaQuery } from "../lib/useMediaQuery";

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

const INK_LABELS: Record<HoloInkChoice, string> = {
  auto: "Auto",
  black: "Black",
  white: "White",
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

function buildBgSelectOptions(stage: string): SettingsSelectOption[] {
  const options: SettingsSelectOption[] = BG_SWATCHES.map((color) => ({
    value: color,
    label:
      color === "auto"
        ? BG_COLOR_NAMES[color]
        : `${BG_COLOR_NAMES[color]} (${color})`,
    preview:
      color === "auto"
        ? "linear-gradient(135deg, #e8ecea 50%, #101214 50%)"
        : color,
  }));
  const isCustom =
    HEX_COLOR.test(stage) &&
    !BG_SWATCHES.some((color) => color === stage.toLowerCase());
  return isCustom
    ? [...options, { value: stage, label: `Custom (${stage})`, preview: stage }]
    : options;
}

function buildHoloSelectOptions(holo: string): SettingsSelectOption[] {
  const options: SettingsSelectOption[] = HOLO_SWATCHES.map((preset) => ({
    value: preset.name,
    label: preset.name,
    preview: `linear-gradient(135deg, ${preset.colors.join(", ")})`,
  }));
  return HEX_COLOR.test(holo)
    ? [
        ...options,
        {
          value: holo,
          label: `Custom (${holo})`,
          preview: `linear-gradient(135deg, ${getHoloColors(holo).join(", ")})`,
        },
      ]
    : options;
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
  gyroEnabled: boolean;
  onGyroToggle: () => void;
  onGyroCalibrate: () => void;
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
  gyroEnabled,
  onGyroToggle,
  onGyroCalibrate,
}: OptionsPanelProps) {
  const bgSelectOptions = buildBgSelectOptions(stage);
  const holoSelectOptions = buildHoloSelectOptions(holo);

  return (
    <>
      <div>
        <SettingsSelect
          id="bg-select"
          label="สีพื้นหลัง"
          value={stage}
          options={bgSelectOptions}
          onChange={onStageChange}
        />
        <label className="picker">
          <input
            type="color"
            id="bgpick"
            value={HEX_COLOR.test(stage) ? stage : "#e8ecea"}
            aria-label="เลือกสีพื้นหลังเอง"
            onInput={(e) => onStageChange((e.target as HTMLInputElement).value)}
          />
          <span>เลือกเอง</span>
        </label>
      </div>
      <div>
        <SettingsSelect
          id="holo-select"
          label="สี Holo Card"
          value={holo}
          options={holoSelectOptions}
          onChange={onHoloChange}
        />
        <label className="picker">
          <input
            type="color"
            id="holopick"
            value={HEX_COLOR.test(holo) ? holo : "#009de0"}
            aria-label="เลือกสี Holo Card เอง"
            onInput={(e) => onHoloChange((e.target as HTMLInputElement).value)}
          />
          <span>เลือกสีเอง</span>
        </label>
        <div className="holo-ink-control">
          <span className="opt-label" id="holo-ink-label">
            สีตัวอักษรบน Holo Card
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
                {INK_LABELS[choice]}
              </button>
            ))}
          </div>
        </div>
        <div className="holo-position-control">
          <span className="holo-position-label">
            <label htmlFor="holo-position">ตำแหน่งผสมสี</label>
            <output htmlFor="holo-position">{holoPosition}%</output>
          </span>
          <input
            type="range"
            id="holo-position"
            min="0"
            max="100"
            value={holoPosition}
            aria-label="ตำแหน่งผสมสีของ Holo Card"
            onChange={(e) => onHoloPositionChange(Number(e.currentTarget.value))}
          />
          <button
            type="button"
            className="holo-position-reset"
            onClick={onHoloPositionReset}
          >
            รีเซ็ตตำแหน่ง
          </button>
        </div>
      </div>
      <div>
        <span className="opt-label">การเอียงด้วยมือถือ</span>
        <label className="gyro-toggle">
          <input
            type="checkbox"
            checked={gyroEnabled}
            onChange={onGyroToggle}
          />
          <span className="gyro-switch" aria-hidden="true" />
          <span>{gyroEnabled ? "เปิดอยู่" : "ปิดอยู่"}</span>
        </label>
        {gyroEnabled && (
          <button
            type="button"
            className="gyro-calibrate"
            onClick={onGyroCalibrate}
          >
            ตั้งจุดศูนย์กลาง
          </button>
        )}
      </div>
    </>
  );
}

/* ---------- shell: only owns which shape is open ---------- */

/**
 * Desktop (> 700px): "ตัวเลือก" button with a dropdown underneath.
 * ≤ 700px: gear button that opens a right-side drawer with its own scroll.
 * Every option value lives in the parent and arrives through props.
 */
export default function OptionsPanel(props: OptionsPanelProps) {
  const isDrawer = useMediaQuery(DRAWER_QUERY);
  const [status, setStatus] = useState<PanelStatus>(initialPanelStatus);
  const fabRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  const isClosing = status === "closing";
  const isVisible = status !== "closed";

  function togglePanel() {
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
        <button
          ref={fabRef}
          type="button"
          className="opts-fab"
          aria-label="ตัวเลือก"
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
                <span id="opts-drawer-title">ตัวเลือก</span>
                <button
                  ref={closeRef}
                  type="button"
                  className="opts-drawer-close"
                  aria-label="ปิดตัวเลือก"
                  onClick={requestClose}
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </div>
              <div className="opts-drawer-body">
                <OptionsFields {...props} />
              </div>
            </aside>
          </>
        )}
      </>
    );
  }

  return (
    <div className="opts" id="opts">
      <button
        type="button"
        className="opts-toggle"
        aria-expanded={status === "open"}
        aria-controls="opts-body"
        onClick={togglePanel}
      >
        <span className="opts-label">ตัวเลือก</span>
      </button>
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
