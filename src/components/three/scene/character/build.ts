/**
 * Builds every mesh of the character once, at the detail of the quality
 * tier, and owns their disposal.
 */

import type { BufferGeometry } from "three";
import { buildIris, buildLids } from "./eyes";
import { buildHeadHair } from "./head-shells";
import { buildHeadSkin } from "./head-skin";
import { buildShoes, buildTrousers } from "./legs";
import { buildShirt } from "./torso";

export type CharacterGeometry = {
  /** Head space (origin CHARACTER.headCenter, facing -z). */
  skin: BufferGeometry;
  hair: BufferGeometry;
  lids: BufferGeometry;
  /** Eye space (origin the centre of an eye, looking down -z). */
  iris: BufferGeometry;
  /** Relative to CHARACTER.pelvis. */
  shirt: BufferGeometry;
  /** World space. */
  trousers: BufferGeometry;
  shoes: BufferGeometry;
  dispose: () => void;
};

/** `detail` is the tier's 0.5 / 0.75 / 1 scale for curved surfaces. */
export function buildCharacter(detail: number): CharacterGeometry {
  const parts = {
    skin: buildHeadSkin(detail),
    hair: buildHeadHair(detail),
    lids: buildLids(detail),
    iris: buildIris(detail),
    shirt: buildShirt(detail),
    trousers: buildTrousers(detail),
    shoes: buildShoes(detail),
  };
  return {
    ...parts,
    dispose() {
      for (const geometry of Object.values(parts)) geometry.dispose();
    },
  };
}
