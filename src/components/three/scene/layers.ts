/**
 * Render layers.
 *
 * Everything solid stays on the default layer 0. Decorative volumes that
 * must not darken the baked contact shadows or be hit by the raycaster
 * (light cones, steam, glow sprites, the sky behind the window) go on
 * NO_SHADOW_LAYER: `<mesh layers={NO_SHADOW_LAYER}>`.
 */
export const NO_SHADOW_LAYER = 1;
