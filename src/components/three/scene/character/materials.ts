/**
 * The character's own material variants.
 *
 * His parts are painted with vertex colours (stubble, lips, the chest
 * print, a sole), which the shared materials do not read. Each variant is a
 * clone of the shared material with vertex colours switched on; `sync`
 * copies the shared colours over again whenever the palette was remixed, so
 * the clones follow a theme tween like everything else.
 */

import type { MeshStandardMaterial } from "three";
import type { StudioMaterials } from "../materials";

export type CharacterMaterials = {
  skin: MeshStandardMaterial;
  hair: MeshStandardMaterial;
  shirt: MeshStandardMaterial;
  shoe: MeshStandardMaterial;
  /** Glossy and white: the iris geometry carries absolute colours. */
  eye: MeshStandardMaterial;
  sync: () => void;
  dispose: () => void;
};

const EYE_ROUGHNESS = 0.16;

function painted(source: MeshStandardMaterial, name: string) {
  const clone = source.clone();
  clone.vertexColors = true;
  clone.name = name;
  return clone;
}

export function createCharacterMaterials(
  shared: StudioMaterials,
): CharacterMaterials {
  const skin = painted(shared.skin, "character-skin");
  const hair = painted(shared.hair, "character-hair");
  const shirt = painted(shared.shirt, "character-shirt");
  const shoe = painted(shared.shoe, "character-shoe");
  const eye = painted(shared.painted, "character-eye");
  eye.roughness = EYE_ROUGHNESS;
  return {
    skin,
    hair,
    shirt,
    shoe,
    eye,
    sync() {
      skin.color.copy(shared.skin.color);
      hair.color.copy(shared.hair.color);
      shirt.color.copy(shared.shirt.color);
      shoe.color.copy(shared.shoe.color);
    },
    dispose() {
      skin.dispose();
      hair.dispose();
      shirt.dispose();
      shoe.dispose();
      eye.dispose();
    },
  };
}
