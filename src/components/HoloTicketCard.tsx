import { useEffect, useRef, useState } from "react";
import { readTicketFields } from "../lib/ocr";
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
  onPointerMove,
}: {
  busy: boolean;
  onPick: () => void;
  onSample: () => void;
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
        className="btn"
        id="clear"
        onClick={onSample}
        onPointerMove={onPointerMove}
        disabled={busy}
      >
        Use sample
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

export default function HoloTicketCard() {
  const [ticket, setTicket] = useState<TicketData>(DEFAULT_TICKET);
  const [qrSrc, setQrSrc] = useState(() => makePlaceholderQR());
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<StageChoice>("auto");
  const [optionsOpen, setOptionsOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 700 : true,
  );

  const sceneRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const keyPos = useRef({ x: 50, y: 50 });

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

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const scene = sceneRef.current;
    const card = cardRef.current;
    if (!scene || !card) return;
    card.classList.add("active");
    const r = scene.getBoundingClientRect();
    setCardPos(
      ((e.clientX - r.left) / r.width) * 100,
      ((e.clientY - r.top) / r.height) * 100,
    );
  }

  function handlePointerLeave() {
    resetCard();
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") resetCard();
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
          messages.push(`อ่านข้อความได้ ${count} ฟิลด์ ตรวจความถูกต้องอีกครั้งก่อนใช้งาน`);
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

  function handleButtonPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const b = e.currentTarget;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--mx", `${e.clientX - r.left}px`);
    b.style.setProperty("--my", `${e.clientY - r.top}px`);
  }

  return (
    <>
      <details
        className="opts"
        id="opts"
        open={optionsOpen}
        onToggle={(e) =>
          setOptionsOpen((e.currentTarget as HTMLDetailsElement).open)
        }
      >
        <summary>ตัวเลือก</summary>
        <div className="opts-body">
          <div>
            <span className="opt-label" id="bgl">
              สีพื้นหลัง
            </span>
            <div
              className="swatches"
              id="swatches"
              role="group"
              aria-labelledby="bgl"
            >
              {BG_SWATCHES.map((c) => {
                const isAuto = c === "auto";
                const selected = isAuto
                  ? stage === "auto"
                  : stage.toLowerCase() === c;
                return (
                  <button
                    key={c}
                    type="button"
                    className={`sw${isAuto ? " auto" : ""}`}
                    data-c={c}
                    aria-label={
                      isAuto
                        ? "สีพื้นหลังอัตโนมัติ (ตามธีมเครื่อง)"
                        : `สีพื้นหลัง ${c}`
                    }
                    aria-pressed={selected}
                    style={
                      !isAuto
                        ? ({ ["--c" as string]: c } as React.CSSProperties)
                        : undefined
                    }
                    onClick={() => setStage(c)}
                  />
                );
              })}
            </div>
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

      <TicketActions
        busy={busy}
        onPick={() => fileRef.current?.click()}
        onSample={handleUseSample}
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
      <p className="note">
        เลื่อนเมาส์ผ่านการ์ด หรือลากนิ้วบนมือถือ
        อัปโหลดรูปตั๋วแล้วระบบจะอ่านข้อความและตัด QR มาใส่ให้ (QR
        ตัวอย่างสแกนไม่ได้)
      </p>
      <p className="credit">By Oran Wiriya · made with Claude</p>
    </>
  );
}
