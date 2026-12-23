import type { CaptureNode } from "html-to-image";

const MASKED_CODE = "••••-•••-•••";

function makeLockIcon(doc: Document) {
  const icon = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("width", "28");
  icon.setAttribute("height", "28");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "1.8");
  icon.setAttribute("stroke-linecap", "round");
  icon.setAttribute("stroke-linejoin", "round");
  icon.setAttribute("aria-hidden", "true");

  const shackle = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  shackle.setAttribute("d", "M8 10V7a4 4 0 0 1 8 0v3");

  const body = doc.createElementNS("http://www.w3.org/2000/svg", "rect");
  body.setAttribute("x", "5");
  body.setAttribute("y", "10");
  body.setAttribute("width", "14");
  body.setAttribute("height", "10");
  body.setAttribute("rx", "2");

  const keyhole = doc.createElementNS("http://www.w3.org/2000/svg", "circle");
  keyhole.setAttribute("cx", "12");
  keyhole.setAttribute("cy", "15");
  keyhole.setAttribute("r", "1.4");
  keyhole.setAttribute("fill", "currentColor");
  keyhole.setAttribute("stroke", "none");

  icon.append(shackle, body, keyhole);
  return icon;
}

function makeQrLabel(doc: Document) {
  const label = doc.createElement("span");
  label.textContent = "QR hidden";
  label.style.cssText =
    "font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;font-weight:700;line-height:1.2;letter-spacing:.02em;white-space:nowrap;";
  label.style.color = "#161616";
  label.style.setProperty("-webkit-text-fill-color", "#161616");
  return label;
}

export function censorSensitiveContent(
  original: CaptureNode,
  copy: CaptureNode,
) {
  if (original.matches(".qr")) {
    copy.style.filter = "none";
    copy.style.background = "#f7f4ec";
    copy.style.color = "#161616";
    copy.style.display = "flex";
    copy.style.flexDirection = "column";
    copy.style.alignItems = "center";
    copy.style.justifyContent = "center";
    copy.style.gap = "6px";
    copy.replaceChildren(
      makeLockIcon(copy.ownerDocument),
      makeQrLabel(copy.ownerDocument),
    );
    return;
  }

  if (original.matches(".ids")) {
    copy
      .querySelectorAll<HTMLElement>(
        '[data-f="entrant"], [data-f="order"]',
      )
      .forEach((value) => {
        value.textContent = MASKED_CODE;
        value.style.whiteSpace = "nowrap";
        value.style.overflowWrap = "normal";
      });
  }
}

export type ExportSheetInput = {
  front: HTMLElement;
  back: HTMLElement;
  card: HTMLElement;
  scene: HTMLElement;
  note: string;
};

const EXPORT_CARD_VARS = ["--px", "--py", "--co", "--pc"] as const;

function cloneFaceForExport(
  source: HTMLElement,
  height: number,
  isBack: boolean,
  note: string,
) {
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute("inert");
  clone.removeAttribute("aria-hidden");
  clone.removeAttribute("tabindex");
  clone.style.position = "relative";
  clone.style.inset = "auto";
  clone.style.transform = "none";
  clone.style.width = "100%";
  clone.style.height = `${height}px`;
  clone.style.visibility = "visible";
  clone.style.backfaceVisibility = "visible";
  clone.style.setProperty("-webkit-backface-visibility", "visible");

  if (isBack) {
    const textarea = clone.querySelector<HTMLTextAreaElement>("textarea");
    if (textarea) {
      const text = document.createElement("div");
      text.className = `${textarea.className} note-input-static`;
      text.textContent = note;
      textarea.replaceWith(text);
    }
  }

  return clone;
}

/**
 * Shrinks the static note in the export sheet until the whole note fits on the
 * paper, so long notes are never cut off in the exported image.
 */
export function fitExportNote(sheet: HTMLElement) {
  const note = sheet.querySelector<HTMLElement>(".note-input-static");
  const body = note?.closest<HTMLElement>(".note-body");
  if (!note || !body) return;

  let size = parseFloat(getComputedStyle(note).fontSize) || 16;
  const minSize = 9;
  const apply = () => {
    const line = 1.9 * size;
    note.style.fontSize = `${size}px`;
    note.style.lineHeight = `${line}px`;
    body.style.setProperty("--note-line", `${line}px`);
  };

  apply();
  while (note.scrollHeight > body.clientHeight + 1 && size > minSize) {
    size = Math.max(minSize, size - 0.5);
    apply();
  }
}

/** Builds an off-screen sheet with the front above the back for one PNG export. */
export function createExportSheet({
  front,
  back,
  card,
  scene,
  note,
}: ExportSheetInput) {
  const rect = front.getBoundingClientRect();
  const width = Math.round(rect.width);
  const height = Math.round(rect.height);
  const cardStyle = getComputedStyle(card);
  const sceneStyle = getComputedStyle(scene);
  const background =
    getComputedStyle(document.body).backgroundColor || "#e8ecea";

  const sheet = document.createElement("div");
  sheet.className = "export-sheet";
  sheet.setAttribute("aria-hidden", "true");
  sheet.style.background = background;

  const faces: Array<[HTMLElement, boolean]> = [
    [front, false],
    [back, true],
  ];
  for (const [source, isBack] of faces) {
    const wrap = document.createElement("div");
    wrap.className = "card export-card";
    wrap.style.width = `${width}px`;
    for (const name of EXPORT_CARD_VARS) {
      wrap.style.setProperty(name, cardStyle.getPropertyValue(name));
    }
    wrap.style.setProperty("--mark", sceneStyle.getPropertyValue("--mark"));
    wrap.append(cloneFaceForExport(source, height, isBack, note));
    sheet.append(wrap);
  }

  return sheet;
}
