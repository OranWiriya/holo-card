import type { MessageKey } from "./i18n";

export type NoteArtOption = {
  value: string;
  label: string;
  image: string;
};

/** Artwork choices for the note back. "none" means no artwork. */
export const NOTE_ART_OPTIONS: readonly NoteArtOption[] = [
  { value: "neon", label: "Neon", image: "/agents/neon.png" },
  { value: "phoenix", label: "Phoenix", image: "/agents/phoenix.png" },
  { value: "raze", label: "Raze", image: "/agents/raze.png" },
  { value: "reyna", label: "Reyna", image: "/agents/reyna.png" },
  { value: "waylay", label: "Waylay", image: "/agents/waylay.png" },
  { value: "yoru", label: "Yoru", image: "/agents/yoru.png" },
  { value: "astra", label: "Astra", image: "/agents/astra.png" },
  { value: "brimstrone", label: "Brimstrone", image: "/agents/brimstrone.png" },
  { value: "clove", label: "Clove", image: "/agents/clove.png" },
  { value: "harbor", label: "Harbor", image: "/agents/harbor.png" },
  { value: "omen", label: "Omen", image: "/agents/omen.png" },
  { value: "miks", label: "Miks", image: "/agents/miks.png" },
  { value: "viper", label: "Viper", image: "/agents/viper.png" },
  { value: "hush", label: "Hush", image: "/agents/hush.png" },
  { value: "iso", label: "Iso", image: "/agents/iso.png" },
  { value: "jett", label: "Jett", image: "/agents/jett.png" },
  { value: "breach", label: "Breach", image: "/agents/breach.png" },
  { value: "fade", label: "Fade", image: "/agents/fade.png" },
  { value: "gekko", label: "Gekko", image: "/agents/gekko.png" },
  { value: "kayo", label: "KAYO", image: "/agents/kayo.png" },
  { value: "skye", label: "Skye", image: "/agents/skye.png" },
  { value: "sova", label: "Sova", image: "/agents/sova.png" },
  { value: "tejo", label: "Tejo", image: "/agents/tejo.png" },
  { value: "chamber", label: "Chamber", image: "/agents/chamber.png" },
  { value: "cypher", label: "Cypher", image: "/agents/cypher.png" },
  { value: "deadlock", label: "Deadlock", image: "/agents/deadlock.png" },
  { value: "killjoy", label: "Killjoy", image: "/agents/killjoy.png" },
  { value: "sage", label: "Sage", image: "/agents/sage.png" },
  { value: "vyse", label: "Vyse", image: "/agents/vyse.png" },
  { value: "veto", label: "Veto", image: "/agents/veto.png" },
];

export function findNoteArt(value: string): NoteArtOption | undefined {
  return NOTE_ART_OPTIONS.find((option) => option.value === value);
}

export type NoteArtEffectDef = {
  value: string;
  labelKey: MessageKey;
  filter: string;
  opacity: number;
};

/** Visual effects applied to the note artwork. */
export const NOTE_ART_EFFECTS: readonly NoteArtEffectDef[] = [
  { value: "default", labelKey: "neonEffectDefault", filter: "none", opacity: 0.18 },
  { value: "silhouette", labelKey: "neonEffectSilhouette", filter: "brightness(0)", opacity: 0.25 },
  { value: "inverted", labelKey: "neonEffectInverted", filter: "invert(1)", opacity: 0.18 },
  { value: "sepia", labelKey: "neonEffectSepia", filter: "sepia(1)", opacity: 0.22 },
  { value: "hue", labelKey: "neonEffectHue", filter: "hue-rotate(120deg)", opacity: 0.18 },
  { value: "mono", labelKey: "neonEffectMono", filter: "grayscale(1) contrast(1.4)", opacity: 0.22 },
];

export const NOTE_ART_DEFAULT_EFFECT = "default";
export const NOTE_ART_DEFAULT_SIZE = 90;
export const NOTE_ART_DEFAULT_POS_X = 30;
