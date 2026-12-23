/**
 * Who draws the frame. By default the game calls renderer.render(scene, camera);
 * one feature (a post-processing pipeline) may take the frame over with
 * GameContext.setRenderOverride. The game clears the override when a scene is left.
 */
export type RenderOverride<C> = (camera: C) => void;

export class FrameSlot<C> {
  private override: RenderOverride<C> | null = null;

  get active(): boolean {
    return this.override !== null;
  }

  /** Takes over the frame, or gives it back with null. Two features fighting over it is a bug: it warns. */
  set(render: RenderOverride<C> | null): void {
    if (render && this.override && render !== this.override) {
      console.warn('setRenderOverride: a second render override replaced the active one; only one feature may own the frame.');
    }
    this.override = render;
  }

  clear(): void {
    this.override = null;
  }

  /** Draws one frame: the override with this frame's camera, or the default render. */
  render(camera: C, fallback: () => void): void {
    if (this.override) this.override(camera);
    else fallback();
  }
}
