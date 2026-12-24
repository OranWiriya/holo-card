export type TeamGroup = "VCT Pacific" | "VCT EMEA" | "VCT America";

export type Team = {
  id: string;
  name: string;
  group: TeamGroup;
  /** Five gradient stops. Fan-picked approximations, not official brand colors. */
  colors: string[];
  /** Force card text ink when auto contrast is not readable enough. */
  ink?: "black" | "white";
};

/** Cheer teams, ordered by league group. IDs are used in "team:<id>" selections. */
export const TEAMS: readonly Team[] = [
  {
    id: "t1",
    name: "T1",
    group: "VCT Pacific",
    colors: ["#e2012d", "#ff4d5e", "#8a0019", "#ff9aa2", "#f5f5f5"],
  },
  {
    id: "prx",
    name: "Paper Rex",
    group: "VCT Pacific",
    colors: ["#ff4fa3", "#d63ea8", "#8b3fd1", "#4b2a8a", "#ffd1e8"],
  },
  {
    id: "geng",
    name: "Gen.G",
    group: "VCT Pacific",
    colors: ["#d9b36a", "#e6c98a", "#a8853f", "#1a1a1a", "#f5ead0"],
  },
  {
    id: "zeta",
    name: "ZETA DIVISION",
    group: "VCT Pacific",
    colors: ["#141414", "#3d3d3d", "#f5f5f5", "#8a8a8a", "#ffffff"],
  },
  {
    id: "crazy-raccoon",
    name: "Crazy Raccoon",
    group: "VCT Pacific",
    colors: ["#c1121f", "#e63946", "#7a0d16", "#141414", "#ffd6d6"],
  },
  {
    id: "rrq",
    name: "Rex Regum Qeon",
    group: "VCT Pacific",
    colors: ["#d99a00", "#f0b429", "#7a5200", "#141414", "#ffdf9e"],
  },
  {
    id: "gam",
    name: "GAM Esports",
    group: "VCT Pacific",
    colors: ["#ffd400", "#ffb800", "#8a6d00", "#141414", "#fff3c2"],
    ink: "white",
  },
  {
    id: "full-sense",
    name: "FULL SENSE",
    group: "VCT Pacific",
    colors: ["#ff4d00", "#ff7a29", "#b32e00", "#1a1a1a", "#ffe0cc"],
  },
  {
    id: "varrel",
    name: "VARREL",
    group: "VCT Pacific",
    colors: ["#35705f", "#4a8a76", "#12332c", "#b39a6a", "#e8dcc0"],
  },
  {
    id: "xipto",
    name: "Xipto Esports",
    group: "VCT Pacific",
    colors: ["#141414", "#2e2e2e", "#5c0a0a", "#c00000", "#ff3b3b"],
  },
  {
    id: "qt-dig",
    name: "QT DIG∞",
    group: "VCT Pacific",
    colors: ["#b91c1c", "#ef4444", "#7f1d1d", "#171717", "#fecaca"],
  },
  {
    id: "sharper",
    name: "Sharper Esports",
    group: "VCT Pacific",
    colors: ["#0040c0", "#3d7ae0", "#000018", "#e8e8e8", "#ffffff"],
  },
  {
    id: "fnc",
    name: "Fnatic",
    group: "VCT EMEA",
    colors: ["#ff9d00", "#ff7a00", "#b34700", "#1f1f1f", "#ffd9a0"],
  },
  {
    id: "sen",
    name: "Sentinels",
    group: "VCT America",
    colors: ["#e4002b", "#ff5a5f", "#8f001c", "#2b2b2b", "#f5f5f5"],
  },
];

export function findTeam(id: string): Team | undefined {
  return TEAMS.find((team) => team.id === id);
}
