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
