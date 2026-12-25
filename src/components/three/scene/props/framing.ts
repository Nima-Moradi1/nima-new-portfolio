/**
 * How a photograph is fitted into a frame opening of another shape: scaled
 * to cover it, cropped around a focus point. Pure, so it is unit-tested.
 */

import { clamp } from "../math";

export type Crop = {
  /** Fraction of the image shown along each axis (texture `repeat`). */
  repeatX: number;
  repeatY: number;
  /** Where the shown part starts (texture `offset`). */
  offsetX: number;
  offsetY: number;
};

/**
 * `imageAspect` and `openingAspect` are width / height. `focusX` and
 * `focusY` (0..1, origin bottom left) name the point of the image that
 * should stay in the middle of the opening where the crop allows it.
 */
export function coverCrop(
  imageAspect: number,
  openingAspect: number,
  focusX = 0.5,
  focusY = 0.5,
): Crop {
  if (openingAspect < imageAspect) {
    const repeatX = openingAspect / imageAspect;
    return {
      repeatX,
      repeatY: 1,
      offsetX: clamp(focusX - repeatX / 2, 0, 1 - repeatX),
      offsetY: 0,
    };
  }
  const repeatY = imageAspect / openingAspect;
  return {
    repeatX: 1,
    repeatY,
    offsetX: 0,
    offsetY: clamp(focusY - repeatY / 2, 0, 1 - repeatY),
  };
}
