import { findTeam } from "./teams";

export const BG_SWATCHES = [
  "auto",
  "#e8ecea",
  "#101214",
  "#b9fae1",
  "#f4dcdb",
  "#a0a2c6",
  "#009de0",
  "#a5f834",
] as const;

export const HOLO_SWATCHES = [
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

export const BG_COLOR_NAMES: Record<string, string> = {
  auto: "ตามธีมเครื่อง",
  "#e8ecea": "Mist",
  "#101214": "Midnight",
  "#b9fae1": "Mint",
  "#f4dcdb": "Rose",
  "#a0a2c6": "Lavender",
  "#009de0": "Ocean blue",
  "#a5f834": "Lime",
};

export const HOLO_INK_CHOICES = ["auto", "black", "white"] as const;

export type HoloInkChoice = (typeof HOLO_INK_CHOICES)[number];

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function mixHex(base: string, target: string, amount: number): string {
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

/** Returns the five gradient stops for a preset name, a team selection, or a custom hex color. */
export function getHoloColors(selection: string): string[] {
  if (selection.startsWith("team:")) {
    const team = findTeam(selection.slice(5));
    if (team) return [...team.colors];
  }

  const preset = HOLO_SWATCHES.find((item) => item.name === selection);
  if (preset) return [...preset.colors];

  if (HEX_COLOR.test(selection)) {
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
