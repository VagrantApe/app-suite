import type { PerspectiveCamera } from 'three';

/**
 * Distance at which a sphere of the given radius fits inside the camera's view
 * in both directions. In portrait the horizontal field of view is the narrow
 * one, so a distance chosen for landscape cuts the sides off on a phone.
 */
export function fitDistance(radius: number, verticalFovDegrees: number, aspect: number): number {
  const vertical = (verticalFovDegrees * Math.PI) / 180;
  const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
  return radius / Math.sin(Math.min(vertical, horizontal) / 2);
}

/**
 * Moves the camera along its current line of sight so a sphere around the
 * target fits the view. Call it on enter and again on every Resized message.
 */
export function frameSphere(
  camera: PerspectiveCamera,
  target: { x: number; y: number; z: number },
  radius: number,
  aspect: number,
): void {
  const dx = camera.position.x - target.x;
  const dy = camera.position.y - target.y;
  const dz = camera.position.z - target.z;
  const length = Math.hypot(dx, dy, dz) || 1;
  const distance = fitDistance(radius, camera.fov, aspect);
  camera.position.set(
    target.x + (dx / length) * distance,
    target.y + (dy / length) * distance,
    target.z + (dz / length) * distance,
  );
  camera.lookAt(target.x, target.y, target.z);
}
