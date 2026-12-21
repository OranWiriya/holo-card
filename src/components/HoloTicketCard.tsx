import { useEffect, useRef, useState } from "react";
import {
  SettingsSelect,
  type SettingsSelectOption,
} from "./SettingsSelect";
import { readTicketFields } from "../lib/ocr";
import {
  createOrientationCalibration,
  mapOrientationToCard,
  requestDeviceOrientationPermission,
  supportsDeviceOrientation,
  type OrientationCalibration,
} from "../lib/deviceOrientation";
import {
  DEFAULT_TICKET,
  SPARKLE_MARK,
  cropQrFromImage,
  makePlaceholderQR,
  type TicketData,
} from "../lib/ticket";

const BG_SWATCHES = [
  "auto",
  "#e8ecea",
  "#101214",
  "#b9fae1",
  "#f4dcdb",
  "#a0a2c6",
  "#009de0",
  "#a5f834",
] as const;

const HOLO_SWATCHES = [
  { name: "Pacific", colors: ["#009de0", "#00d1d8", "#4ac692", "#6bd771", "#a5f834"] },
  { name: "EMEA", colors: ["#d8f52b", "#b8d735", "#9872c9", "#7029ed", "#5b16f4"] },
  { name: "America", colors: ["#ff5e00", "#ff8c00", "#ffb900", "#f0d52b", "#b8d735"] },
  { name: "China", colors: ["#ff235d", "#f45d87", "#d784a0", "#9dd3c2", "#54dec4"] },
  { name: "Pink", colors: ["#ff3f8e", "#ff6ba6", "#ff8cbb", "#f2448d", "#ffb3d3"] },
  { name: "CS2", colors: ["#ffae1a", "#df8e24", "#9b7134", "#394783", "#273675"] },
  { name: "dark-sky", colors: ["#063454", "#12577f", "#267fac", "#42a9d5", "#123f69"] },
  { name: "Ice", colors: ["#38bdf8", "#67e8f9", "#bae6fd", "#c4b5fd", "#f0abfc"] },
  { name: "Mono", colors: ["#52525b", "#a1a1aa", "#d4d4d8", "#71717a", "#fafafa"] },
] as const;

const BG_COLOR_NAMES: Record<string, string> = {
  auto: "ตามธีมเครื่อง",
  "#e8ecea": "Mist",
  "#101214": "Midnight",
  "#b9fae1": "Mint",
  "#f4dcdb": "Rose",
  "#a0a2c6": "Lavender",
  "#009de0": "Ocean blue",
  "#a5f834": "Lime",
};

function StatusMessage({ text }: { text: string }) {
  return (
    <p className="hint" id="status" role="status" aria-live="polite">
      {text}
    </p>
  );
}

function TicketActions({
  busy,
  onPick,
  onSample,
  onExport,
  onPointerMove,
}: {
  busy: boolean;
  onPick: () => void;
  onSample: () => void;
  onExport: () => void;
  onPointerMove: React.PointerEventHandler<HTMLButtonElement>;
}) {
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
        Upload ticket
      </button>
      <button
        type="button"
        className="btn secondary"
        id="clear"
        onClick={onSample}
        onPointerMove={onPointerMove}
        disabled={busy}
      >
        Use sample
      </button>
      <button
        type="button"
        className="btn secondary"
        id="export"
        onClick={onExport}
        onPointerMove={onPointerMove}
        disabled={busy}
      >
        Export PNG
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

function mixHex(base: string, target: string, amount: number) {
  const from = [1, 3, 5].map((i) => parseInt(base.slice(i, i + 2), 16));
  const to = [1, 3, 5].map((i) => parseInt(target.slice(i, i + 2), 16));
  return `#${to
    .map((channel, i) =>
      Math.round(from[i] + (channel - from[i]) * amount)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function getHoloColors(selection: string) {
  const preset = HOLO_SWATCHES.find((item) => item.name === selection);
  if (preset) return [...preset.colors];

  if (/^#[0-9a-f]{6}$/i.test(selection)) {
    return [
      mixHex(selection, "#ffffff", 0.15),
      mixHex(selection, "#00d1d8", 0.55),
      selection,
      mixHex(selection, "#d946ef", 0.45),
      mixHex(selection, "#ffffff", 0.65),
    ];
  }

  return [...HOLO_SWATCHES[0].colors];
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
type HoloInkChoice = "auto" | "black" | "white";

export default function HoloTicketCard() {
  const [ticket, setTicket] = useState<TicketData>(DEFAULT_TICKET);
  const [qrSrc, setQrSrc] = useState(() => makePlaceholderQR());
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<StageChoice>("auto");
  const [holo, setHolo] = useState(() => {
    const saved = loadStored("holo");
    return saved === "Ocean" ? "Pacific" : saved || "Pacific";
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
  const [gyroEnabled, setGyroEnabled] = useState(() =>
    loadStored("gyro") === "true",
  );
  const [optionsOpen, setOptionsOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 700 : true,
  );
  const [optionsClosing, setOptionsClosing] = useState(false);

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

  // Apply sparkle mask once.
  useEffect(() => {
    sceneRef.current?.style.setProperty("--mark", SPARKLE_MARK);
  }, []);

  // Load stored background choice.
  useEffect(() => {
    const saved = loadStored("stage");
    if (saved && saved !== "auto") setStage(saved);
  }, []);

  // Apply background to :root.
  useEffect(() => {
    const root = document.documentElement.style;
    const keys = ["--stage", "--stage-ink", "--stage-soft", "--faint"];
    for (const k of keys) root.removeProperty(k);

    const isHex = /^#[0-9a-f]{6}$/i.test(stage);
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
    const ink =
      holoInk === "auto"
        ? averageLuminance > 0.36
          ? "#161616"
          : "#ffffff"
        : holoInk === "black"
          ? "#161616"
          : "#ffffff";
    root.setProperty("--holo-ink", ink);
    store("holo", holo);
  }, [holo, holoInk]);

  useEffect(() => {
    store("holo-ink", holoInk);
  }, [holoInk]);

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

  // Cleanup object URL on unmount.
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  function revokeQrUrl() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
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
  }

  function applyGyroOrientation(
    beta: number,
    gamma: number,
  ) {
    const card = cardRef.current;
    if (!card) return;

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
  }

  async function toggleGyro() {
    if (gyroEnabled) {
      setGyroEnabled(false);
      store("gyro", "false");
      resetCard();
      setStatus("ปิดการเอียงด้วยเซ็นเซอร์มือถือแล้ว");
      return;
    }

    if (!supportsDeviceOrientation()) {
      setStatus("อุปกรณ์นี้ไม่รองรับ Device Orientation");
      return;
    }

    const permission = await requestDeviceOrientationPermission();
    if (permission !== "granted") {
      setStatus(
        permission === "denied"
          ? "ไม่ได้รับอนุญาตให้ใช้เซ็นเซอร์การเอียง"
          : "อุปกรณ์นี้ไม่รองรับ Device Orientation",
      );
      return;
    }

    setGyroEnabled(true);
    store("gyro", "true");
    setStatus("เปิดการเอียงด้วยเซ็นเซอร์มือถือแล้ว");
  }

  function calibrateGyro() {
    gyroCalibration.current = createOrientationCalibration(
      gyroLast.current.beta,
      gyroLast.current.gamma,
    );
    applyGyroOrientation(gyroLast.current.beta, gyroLast.current.gamma);
    setStatus("ปรับจุดศูนย์กลางการเอียงแล้ว");
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const scene = sceneRef.current;
    const card = cardRef.current;
    if (!scene || !card || gyroEnabled) return;
    card.classList.add("active");
    const r = scene.getBoundingClientRect();
    setCardPos(
      ((e.clientX - r.left) / r.width) * 100,
      ((e.clientY - r.top) / r.height) * 100,
    );
  }

  function handlePointerLeave() {
    if (!gyroEnabled) resetCard();
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" && !gyroEnabled) resetCard();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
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
      const face = card.querySelector<HTMLElement>(".face");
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
      setStatus("กำลังตัด QR…");
      const bmp = await createImageBitmap(file);
      const messages: string[] = [];

      const qrBlob = await cropQrFromImage(bmp);
      if (qrBlob) {
        revokeQrUrl();
        const nextUrl = URL.createObjectURL(qrBlob);
        objectUrlRef.current = nextUrl;
        setQrSrc(nextUrl);
        messages.push("ตัด QR ใส่การ์ดแล้ว");
      } else {
        messages.push("ไม่พบ QR ในรูป (คง QR เดิมไว้)");
      }

      setStatus(`${messages.join(" · ")} · กำลังอ่านข้อความ…`);
      try {
        const result = await readTicketFields(bmp);
        if ("fields" in result) {
          console.log("[holo-card] OCR text:", result.text);
          console.log("[holo-card] OCR fields:", result.fields);
          setTicket((prev) => ({ ...prev, ...result.fields }));
          const count = Object.keys(result.fields).length;
          messages.push(
            `อ่านข้อความได้ ${count} ฟิลด์ ตรวจความถูกต้องอีกครั้งก่อนใช้งาน`,
          );
        } else {
          messages.push("อ่านข้อความจากรูปไม่ได้");
        }
      } catch (e) {
        const code = (e as { code?: string } | null)?.code;
        console.error("[holo-card] OCR failed:", e);
        messages.push(
          code === "not_granted"
            ? "ข้ามการอ่านข้อความ เพราะไม่ได้อนุญาต"
            : "อ่านข้อความไม่สำเร็จ ลองใหม่อีกครั้ง",
        );
      }

      setStatus(messages.join(" · "));
    } catch {
      setStatus("เปิดรูปนี้ไม่ได้ ลองไฟล์ PNG หรือ JPG");
    } finally {
      setBusy(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f || !f.type.startsWith("image/")) return;
    void processTicket(f);
  }

  function handleUseSample() {
    revokeQrUrl();
    setQrSrc(makePlaceholderQR());
    setTicket(DEFAULT_TICKET);
    setStatus("");
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleExport() {
    if (busy) return;
    const face = cardRef.current?.querySelector<HTMLElement>(".face");
    if (!face) return;

    setBusy(true);
    setStatus("กำลังสร้างไฟล์ PNG…");
    try {
      await document.fonts?.ready;
      const { toBlob } = await import("html-to-image");
      const blob = await toBlob(face, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: "#161616",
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
      setStatus("ส่งออก PNG เรียบร้อยแล้ว");
    } catch (error) {
      console.error("[holo-card] PNG export failed:", error);
      setStatus("ส่งออก PNG ไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  function handleButtonPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const b = e.currentTarget;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--mx", `${e.clientX - r.left}px`);
    b.style.setProperty("--my", `${e.clientY - r.top}px`);
  }

  function handleOptionsToggle(e: React.MouseEvent<HTMLElement>) {
    e.preventDefault();
    if (optionsOpen) {
      setOptionsClosing(true);
      window.setTimeout(() => {
        setOptionsClosing(false);
        setOptionsOpen(false);
      }, 200);
      return;
    }
    setOptionsClosing(false);
    setOptionsOpen(true);
  }

  const bgSelectOptions: SettingsSelectOption[] = BG_SWATCHES.map((color) => ({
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
  if (
    /^#[0-9a-f]{6}$/i.test(stage) &&
    !BG_SWATCHES.some((color) => color === stage.toLowerCase())
  ) {
    bgSelectOptions.push({
      value: stage,
      label: `Custom (${stage})`,
      preview: stage,
    });
  }

  const holoSelectOptions: SettingsSelectOption[] = HOLO_SWATCHES.map((preset) => ({
    value: preset.name,
    label: preset.name,
    preview: `linear-gradient(135deg, ${preset.colors.join(", ")})`,
  }));
  if (/^#[0-9a-f]{6}$/i.test(holo)) {
    holoSelectOptions.push({
      value: holo,
      label: `Custom (${holo})`,
      preview: `linear-gradient(135deg, ${getHoloColors(holo).join(", ")})`,
    });
  }

  return (
    <>
      <details
        className={`opts${optionsClosing ? " is-closing" : ""}`}
        id="opts"
        open={optionsOpen}
      >
        <summary onClick={handleOptionsToggle}>
          <span className="opts-label">ตัวเลือก</span>
          <span className="opts-icon" aria-hidden="true">⚙</span>
        </summary>
        <div className="opts-body">
          <div>
            <SettingsSelect
              id="bg-select"
              label="สีพื้นหลัง"
              value={stage}
              options={bgSelectOptions}
              onChange={setStage}
            />
            <label className="picker">
              <input
                type="color"
                id="bgpick"
                value={/^#[0-9a-f]{6}$/i.test(stage) ? stage : "#e8ecea"}
                aria-label="เลือกสีพื้นหลังเอง"
                onInput={(e) => setStage((e.target as HTMLInputElement).value)}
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
              onChange={setHolo}
            />
            <label className="picker">
              <input
                type="color"
                id="holopick"
                value={/^#[0-9a-f]{6}$/i.test(holo) ? holo : "#009de0"}
                aria-label="เลือกสี Holo Card เอง"
                onInput={(e) => setHolo((e.target as HTMLInputElement).value)}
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
                {(["auto", "black", "white"] as const).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    className="holo-ink-choice"
                    aria-pressed={holoInk === choice}
                    onClick={() => setHoloInk(choice)}
                  >
                    <span
                      className={`holo-ink-swatch ${choice}`}
                      aria-hidden="true"
                    />
                    {choice === "auto"
                      ? "Auto"
                      : choice === "black"
                        ? "Black"
                        : "White"}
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
                onChange={(e) =>
                  setHoloPosition(Number(e.currentTarget.value))
                }
              />
              <button
                type="button"
                className="holo-position-reset"
                onClick={() =>
                  setHoloPosition(holoPositionDefault.current ?? 50)
                }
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
                onChange={() => void toggleGyro()}
              />
              <span
                className="gyro-switch"
                aria-hidden="true"
              />
              <span>{gyroEnabled ? "เปิดอยู่" : "ปิดอยู่"}</span>
            </label>
            {gyroEnabled && (
              <button
                type="button"
                className="gyro-calibrate"
                onClick={calibrateGyro}
              >
                ตั้งจุดศูนย์กลาง
              </button>
            )}
          </div>
        </div>
      </details>

      <div
        className="scene"
        ref={sceneRef}
        onPointerEnter={handlePointerMove}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        onPointerUp={handlePointerUp}
      >
        <div
          className="card"
          id="card"
          ref={cardRef}
          tabIndex={0}
          role="group"
          aria-label="ตั๋วโฮโลแกรม ใช้ลูกศรเพื่อเอียงการ์ด"
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
        >
          <div className="face">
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
                <div className="qr">
                  <img id="qr" alt="QR code ของตั๋ว" src={qrSrc} />
                </div>
                <span
                  className="badge"
                  data-f="count"
                  style={{ display: ticket.count ? undefined : "none" }}
                >
                  {ticket.count}
                </span>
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
        </div>
      </div>

      <div className="page-footer">
        <TicketActions
          busy={busy}
          onPick={() => fileRef.current?.click()}
          onSample={handleUseSample}
          onExport={() => void handleExport()}
          onPointerMove={handleButtonPointerMove}
        />
        <input
          ref={fileRef}
          className="sr"
          type="file"
          id="file"
          accept="image/*"
          tabIndex={-1}
          aria-label="เลือกรูปตั๋ว"
          onChange={handleFileChange}
        />
        <StatusMessage text={status} />
        <div className="footer-meta">
          <p className="note">
            เลื่อนเมาส์ผ่านการ์ด หรือลากนิ้วบนมือถือ
            อัปโหลดรูปตั๋วแล้วระบบจะอ่านข้อความและตัด QR มาใส่ให้ (QR
            ตัวอย่างสแกนไม่ได้)
          </p>
          <p className="credit">
            By{" "}
            <a
              className="credit-link"
              href="https://github.com/OranWiriya/holo-card"
              data-label="Oran Wiriya"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="credit-link-label">Oran Wiriya</span>
            </a>{" "}
            · made with Claude
          </p>
        </div>
      </div>
    </>
  );
}
