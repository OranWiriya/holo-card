import { PSM, type Block } from "tesseract.js";
import { getOcrWorker, releaseOcrWorker } from "./ocrWorker";
import type { TicketData } from "./ticket";

export type OcrWord = {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  conf: number;
};

export type OcrLine = {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  conf: number;
  words: OcrWord[];
};

export type OcrSegment = OcrLine & { compact: string };

type FieldKey = keyof TicketData;

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
const THAI_RANGE = /[\u0e00-\u0e7f]/;
const THAI_MARK = /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/;

/** Turns OCR quirks into a predictable string: Thai digits to ASCII, sara am decomposed, zero-widths gone. */
export function normalizeOcrText(input: string): string {
  return input
    .normalize("NFC")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/[\u0e50-\u0e59]/g, (ch) => String(THAI_DIGITS.indexOf(ch)))
    .replace(/\u0e33/g, "\u0e4d\u0e32");
}

function compactOf(text: string): string {
  return normalizeOcrText(text).replace(/\s+/g, "").toLowerCase();
}

/**
 * Tesseract splits Thai into one token per character cluster and pads them with spaces.
 * Glue Thai clusters back together and keep single spaces around Latin words.
 */
export function joinOcrWords(words: OcrWord[]): string {
  let out = "";
  for (const word of words) {
    const token = normalizeOcrText(word.text).trim();
    if (!token) continue;
    if (!out) {
      out = token;
      continue;
    }
    const prev = out[out.length - 1];
    const glue =
      (THAI_RANGE.test(prev) && THAI_RANGE.test(token[0])) ||
      THAI_MARK.test(token[0]) ||
      /^[.,:;!?%)\]]/.test(token) ||
      /[([{]$/.test(prev);
    out += glue ? token : ` ${token}`;
  }
  return out
    .replace(/\s+([.,:;!?])/g, "$1")
    .replace(/([.,])\s+(?=[\u0e00-\u0e7f])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function buildLines(blocks: Block[] | null | undefined): OcrLine[] {
  const lines: OcrLine[] = [];
  for (const block of blocks ?? []) {
    for (const paragraph of block.paragraphs ?? []) {
      for (const line of paragraph.lines ?? []) {
        const words = (line.words ?? [])
          .map((word) => ({
            text: word.text,
            x0: word.bbox.x0,
            y0: word.bbox.y0,
            x1: word.bbox.x1,
            y1: word.bbox.y1,
            conf: word.confidence,
          }))
          .filter((word) => word.text.trim() && word.conf >= 30);
        if (!words.length) continue;
        const text = joinOcrWords(words);
        if (!text) continue;
        lines.push({
          text,
          x0: Math.min(...words.map((w) => w.x0)),
          y0: Math.min(...words.map((w) => w.y0)),
          x1: Math.max(...words.map((w) => w.x1)),
          y1: Math.max(...words.map((w) => w.y1)),
          conf: line.confidence,
          words,
        });
      }
    }
  }
  return lines.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
}

function toSegments(line: OcrLine): OcrSegment[] {
  const height = Math.max(1, line.y1 - line.y0);
  const sorted = [...line.words].sort((a, b) => a.x0 - b.x0);
  const groups: OcrWord[][] = [];
  let current: OcrWord[] = [];
  let lastX1 = Number.NEGATIVE_INFINITY;

  for (const word of sorted) {
    if (current.length && word.x0 - lastX1 > height * 0.75) {
      groups.push(current);
      current = [];
    }
    current.push(word);
    lastX1 = Math.max(lastX1, word.x1);
  }
  if (current.length) groups.push(current);

  return groups
    .map((group) => {
      const text = joinOcrWords(group);
      return {
        text,
        x0: Math.min(...group.map((w) => w.x0)),
        y0: Math.min(...group.map((w) => w.y0)),
        x1: Math.max(...group.map((w) => w.x1)),
        y1: Math.max(...group.map((w) => w.y1)),
        conf:
          group.reduce((sum, word) => sum + word.conf, 0) / Math.max(1, group.length),
        words: group,
        compact: compactOf(text),
      };
    })
    .filter((segment) => segment.text.length > 0);
}

const NO_AGE_LIMIT = normalizeOcrText("ไม่จำกัดอายุ");
const AGE_VALUE = new RegExp(
  [
    NO_AGE_LIMIT,
    "ทุกช่วงอายุ",
    "ทุกอายุ",
    "ต้องมีอายุ",
    "มีอายุ",
    "อายุ\\s*\\d+",
    "all\\s*ages?",
    "no\\s*age\\s*(?:limit|restriction)",
    "age\\s*(?:restriction|limit)?\\s*[:：]?\\s*\\d",
    "\\b\\d{1,2}\\s*(?:\\+|ปี|plus)",
    "years?\\s*old",
    "must\\s*be\\s*(?:at\\s*least\\s*)?\\d",
  ].join("|"),
  "i",
);

const NOISE =
  /^(?:qrcode|thiseventhasalreadyended)/i;

function isNoiseLine(line: OcrLine): boolean {
  const compact = compactOf(line.text);
  if (!compact) return true;
  if (/qrcode/i.test(compact) && /(ไม่สามารถ|alreadyended|ended)/i.test(compact)) {
    return true;
  }
  if (NOISE.test(compact)) return true;
  // The QR finder pattern gets read as long runs of Thai digits; real prices and
  // order numbers are much shorter than these garbage lines.
  const digits = compact.match(/[0-9]/g)?.length ?? 0;
  if (compact.length >= 20 && digits / compact.length > 0.85) return true;
  const marks = compact.match(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g)?.length ?? 0;
  if (compact.length >= 6 && marks / compact.length > 0.6) return true;
  return false;
}

const LABEL_ALIASES: Array<[FieldKey, string[]]> = [
  ["entrant", ["รหัสผู้เข้าร่วม", "รหัสผู้เข้าร่วมงาน", "entrantcode", "entrant"]],
  [
    "order",
    [
      "หมายเลขคำสั่งซื้อ",
      "เลขที่คำสั่งซื้อ",
      "หมายเลขสั่งซื้อ",
      "orderno",
      "ordernumber",
      "ordercode",
      "order",
      "bookingno",
      "bookingreference",
      "booking",
    ],
  ],
  ["type", ["ประเภทบัตร", "ชนิดบัตร", "tickettype", "ticketclass"]],
  ["price", ["ราคาบัตร", "ราคา", "price"]],
  [
    "date",
    [
      "วันและเวลาที่จัดงาน",
      "วันเวลาที่จัดงาน",
      "วันและเวลา",
      "วันจัดงาน",
      "dateandtime",
      "datetime",
      "eventtime",
      "eventdate",
      "date",
    ],
  ],
  ["venue", ["สถานที่จัดงาน", "สถานที่", "venue", "location"]],
  ["age", ["อายุ", "age"]],
  ["count", ["จำนวนบัตร", "จำนวน", "quantity", "qty"]],
  ["zone", ["โซน", "zone"]],
  ["section", ["ส่วน", "section"]],
  ["seat", ["ที่นั่ง", "seat"]],
  ["brand", ["ผู้จัดงาน", "organizer", "presentedby"]],
];

const BRAND_NAMES: Array<[RegExp, string]> = [
  [/ticketmelon/i, "ticketmelon"],
  [/eventpop/i, "Eventpop"],
  [/thai\s*ticket\s*major|ไทยทิคเก็ตเมเจอร์/i, "ThaiTicketMajor"],
  [/zipevent/i, "Zipevent"],
  [/allticket/i, "AllTicket"],
  [/ticketone/i, "TicketOne"],
];

export function detectBrand(text: string): string | null {
  const normalized = normalizeOcrText(text);
  return BRAND_NAMES.find(([pattern]) => pattern.test(normalized))?.[1] ?? null;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = row;
  }
  return prev[b.length];
}

function sliceCompact(text: string, count: number): string {
  let seen = 0;
  for (let i = 0; i < text.length; i++) {
    if (!/\s/.test(text[i])) seen += 1;
    if (seen === count) return text.slice(i + 1);
  }
  return "";
}

function matchLabel(segment: OcrSegment): { key: FieldKey; rest: string } | null {
  for (const [key, aliases] of LABEL_ALIASES) {
    for (const alias of aliases) {
      const target = compactOf(alias);
      if (segment.compact.startsWith(target)) {
        return { key, rest: sliceCompact(segment.text, target.length) };
      }
      if (target.length < 6) continue;
      const head = segment.compact.slice(0, target.length);
      const tolerance = target.length >= 9 ? 2 : 1;
      if (levenshtein(head, target) <= tolerance) {
        return { key, rest: sliceCompact(segment.text, target.length) };
      }
    }
  }
  return null;
}

const EMPTY_VALUE = /^[\s:：\-–—#|·•*()[\]]*(?:thb|บาท)?[\s:：()[\]]*$/i;

function isUsableValue(value: string): boolean {
  if (!value) return false;
  return value === "-" || !EMPTY_VALUE.test(value);
}

function cleanValue(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === "-" || trimmed === "–" || trimmed === "—") return "-";
  const cleaned = trimmed
    .replace(/^[\s:：\-–—#|·•*.]+/, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,])/g, "$1")
    .trim();
  // A label such as "Order No." can leave a lone period behind; that is not a value.
  return /^[.,;:!?]+$/.test(cleaned) ? "" : cleaned;
}

/** "(THB)", "(บาท)" or an OCR-mangled currency unit such as "(โทธ)" is part of the label, not its value. */
function isUnitOnly(value: string): boolean {
  return /^\([^)]{1,6}\)$/.test(value.trim());
}

function limitValue(value: string): string {
  return value.length > 80 ? `${value.slice(0, 79)}…` : value;
}

/** Finds the value that sits under a label, aligned by horizontal position (handles two columns). */
function findValueBelow(
  label: OcrSegment,
  lines: Array<OcrLine & { segments: OcrSegment[] }>,
  lineIndex: number,
): OcrSegment | null {
  const labelWidth = Math.max(1, label.x1 - label.x0);
  const labelHeight = Math.max(1, label.y1 - label.y0);

  for (let i = lineIndex + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.y0 <= label.y0) continue;
    if (line.y0 - label.y1 > labelHeight * 2.6) break;

    let best: { segment: OcrSegment; score: number } | null = null;
    for (const segment of line.segments) {
      if (!segment.text.trim() || matchLabel(segment)) continue;
      const overlap = Math.min(label.x1, segment.x1) - Math.max(label.x0, segment.x0);
      const center = (segment.x0 + segment.x1) / 2;
      const inside =
        center >= label.x0 - labelWidth * 0.25 &&
        center <= label.x1 + labelWidth * 0.25;
      const score = overlap > 0 ? overlap : inside ? overlap / 2 : Number.NEGATIVE_INFINITY;
      if (score === Number.NEGATIVE_INFINITY) continue;
      if (!best || score > best.score) best = { segment, score };
    }
    if (best) return best.segment;
  }
  return null;
}

const ORDER_CODE = /^[A-Z0-9]{6,12}$/;

function looksLikeCode(value: string): boolean {
  const compact = value.replace(/[\s-]/g, "");
  return ORDER_CODE.test(compact) && /\d/.test(compact) && /[A-Z]/i.test(compact);
}

export type ExtractionResult = {
  fields: Partial<TicketData>;
  usedLines: number;
};

/**
 * Reads ticket fields from OCR lines. Pure: same lines in, same fields out.
 * Labels are matched in Thai and English, then the value is taken from the same
 * segment or from the segment aligned underneath the label.
 */
export function extractTicketFields(lines: OcrLine[]): ExtractionResult {
  const prepared = lines
    .filter((line) => !isNoiseLine(line))
    .map((line) => ({ ...line, segments: toSegments(line) }));

  const fields: Partial<TicketData> = {};
  const usedLines = new Set<number>();

  // "Venue • age" style header, common on Ticketmelon tickets. OCR may read the
  // bullet as *, +, · or |, so all of them count as the separator.
  prepared.forEach((line, index) => {
    const parts = line.text
      .split(/\s*[•*·|+]\s*/)
      .map(cleanValue)
      .filter(Boolean);
    if (parts.length < 2) return;
    const ageIndex = parts.findIndex((part) => AGE_VALUE.test(part));
    if (ageIndex < 0) return;
    const age = parts[ageIndex];
    const venue = parts.find((part, i) => i !== ageIndex && part.length >= 2);
    if (age && !fields.age) fields.age = limitValue(age);
    if (venue && !fields.venue && !AGE_VALUE.test(venue)) {
      fields.venue = limitValue(venue);
    }
    usedLines.add(index);
  });

  const hits: Array<{
    key: FieldKey;
    lineIndex: number;
    segment: OcrSegment;
    rest: string;
  }> = [];

  prepared.forEach((line, lineIndex) => {
    for (const segment of line.segments) {
      const match = matchLabel(segment);
      if (!match) continue;
      hits.push({ key: match.key, lineIndex, segment, rest: match.rest });
    }
  });

  for (const hit of hits) {
    if (fields[hit.key]) continue;
    const own = cleanValue(hit.rest);
    if (isUsableValue(own) && !isUnitOnly(own)) {
      fields[hit.key] = limitValue(own);
      usedLines.add(hit.lineIndex);
      continue;
    }
    const value = findValueBelow(hit.segment, prepared, hit.lineIndex);
    if (!value) continue;
    const text = cleanValue(value.text);
    if (!isUsableValue(text)) continue;
    fields[hit.key] = limitValue(text);
    const valueLine = prepared.findIndex((line) => line.segments.includes(value));
    if (valueLine >= 0) usedLines.add(valueLine);
  }

  // Fallbacks for layouts without readable labels.
  const allText = prepared.map((line) => line.text).join("\n");

  if (!fields.price) {
    const free = prepared.find((line) => /\bfree\b|ฟรี/i.test(line.text));
    if (free) fields.price = limitValue(free.text.match(/\bfree\b|ฟรี/i)?.[0] ?? "FREE");
  }

  if (!fields.date) {
    const dateLine = prepared.find(
      (line) =>
        /\d{1,2}:\d{2}/.test(line.text) &&
        (/\b(?:19|20)\d{2}\b/.test(line.text) ||
          /(?:ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.)/.test(
            line.text,
          )),
    );
    if (dateLine) fields.date = limitValue(dateLine.text);
  }

  if (!fields.order) {
    for (const line of prepared) {
      const code = line.segments.find((segment) => looksLikeCode(segment.text));
      if (!code) continue;
      if (fields.date && fields.date.includes(code.text)) continue;
      fields.order = limitValue(cleanValue(code.text));
      break;
    }
  }

  if (!fields.brand) {
    const brand = detectBrand(allText);
    if (brand) fields.brand = brand;
  }

  // Title: the first readable line that is not a label, value or age/venue header.
  if (!fields.title) {
    const skip = new Set<string>();
    for (const hit of hits) {
      skip.add(hit.segment.compact);
      if (fields[hit.key]) skip.add(compactOf(String(fields[hit.key])));
    }
    for (const [key, value] of Object.entries(fields)) {
      if (typeof value === "string" && value) skip.add(compactOf(value));
      void key;
    }
    const title = prepared.find((line, index) => {
      if (usedLines.has(index)) return false;
      const compact = compactOf(line.text);
      if (compact.length < 2 || compact.length > 80) return false;
      if (skip.has(compact)) return false;
      if (AGE_VALUE.test(line.text)) return false;
      if (/^\d+$/.test(compact)) return false;
      return line.conf >= 45;
    });
    if (title) fields.title = limitValue(title.text);
  }

  // Keep seat fields honest for tickets without assigned seating.
  if (fields.date || fields.order) {
    for (const key of ["zone", "section", "seat"] as const) {
      if (!fields[key]) fields[key] = "–";
    }
    if (!fields.count) fields.count = "";
  }

  return { fields, usedLines: usedLines.size };
}

export type ReadFieldsResult =
  | { text: string; fields: Partial<TicketData>; lineCount: number }
  | { skip: "empty" };

function ocrCanvas(bmp: ImageBitmap): HTMLCanvasElement {
  const max = Math.max(bmp.width, bmp.height);
  const scale = Math.min(4, Math.max(0.5, 1800 / max));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Ticket platforms put a small logo in the footer. Plain OCR often misses it,
 * so the bottom strip is flattened to black on white and read as a single line.
 */
function footerCanvas(bmp: ImageBitmap): HTMLCanvasElement {
  const sourceY = Math.floor(bmp.height * 0.89);
  const sourceHeight = bmp.height - sourceY;
  const scale = Math.min(6, Math.max(2, 1500 / bmp.width));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(sourceHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    bmp,
    0,
    sourceY,
    bmp.width,
    sourceHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = image.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const luminance = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
    const value = luminance < 215 ? 0 : 255;
    pixels[i] = value;
    pixels[i + 1] = value;
    pixels[i + 2] = value;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export async function readTicketFields(bmp: ImageBitmap): Promise<ReadFieldsResult> {
  const canvas = ocrCanvas(bmp);
  const initStarted = performance.now();
  const worker = await getOcrWorker();
  console.log(
    `[holo-card] OCR worker ready in ${Math.round(performance.now() - initStarted)}ms`,
  );

  try {
    // The footer pass switches to SINGLE_BLOCK, so every upload starts from AUTO.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    const recognizeStarted = performance.now();
    const { data } = await worker.recognize(canvas, {}, { blocks: true, text: true });
    console.log(
      `[holo-card] OCR recognized in ${Math.round(performance.now() - recognizeStarted)}ms`,
    );
    const lines = buildLines(data.blocks);
    if (!lines.length) return { skip: "empty" };
    const text = lines.map((line) => line.text).join("\n");
    const fields = extractTicketFields(lines).fields;

    if (!fields.brand) {
      try {
        await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
        const footer = await worker.recognize(footerCanvas(bmp));
        const brand = detectBrand(footer.data.text);
        if (brand) fields.brand = brand;
      } catch {
        // The brand is optional; keep the card usable if the footer pass fails.
      } finally {
        await worker
          .setParameters({ tessedit_pageseg_mode: PSM.AUTO })
          .catch(() => {});
      }
    }

    return { text, fields, lineCount: lines.length };
  } catch (error) {
    // A broken worker would fail every later upload, so rebuild it next time.
    await releaseOcrWorker();
    throw error;
  }
}
