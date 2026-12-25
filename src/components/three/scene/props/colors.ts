/**
 * Vertex colours of the static props. They are baked into one merged mesh
 * (see static-geometry.ts), so only colours that look the same in daylight
 * and lamplight belong here: natural materials from the palette and site
 * tokens used as paint. Nothing ad hoc.
 */

import { PALETTES, TOKENS } from "../palette";

const natural = PALETTES.dark.colors;
const token = TOKENS.dark;

export const INK = {
  frame: natural.plasticDark,
  mount: natural.paperWhite,
  shelf: natural.woodLight,
  steel: natural.metal,
  iron: natural.metalDark,
  plastic: natural.plasticDark,
  plasticLight: natural.plasticLight,
  cushion: natural.fabricDark,
  fabric: natural.fabric,
  paper: natural.paperWhite,
  ceramic: natural.ceramic,
  terracotta: natural.terracotta,
  soil: natural.woodDark,
  coffee: natural.woodDark,
  leaf: natural.leaf,
  leafDark: natural.leafDark,
  stem: natural.leafDark,
  accent: token.signal,
  duck: token.warning,
  beak: token.coral,
} as const;
