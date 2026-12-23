/**
 * Fixed-step game loop. update() always receives the same dt (1/60 s), so the
 * simulation is deterministic; render() runs once per animation frame.
 */
export const STEP = 1 / 60;

export class Loop {
  /** While true, render continues and update is skipped. */
  paused = false;
  private frameId = 0;
  private last = 0;
  private acc = 0;
  private running = false;

  constructor(
    private readonly update: (dt: number) => void,
    private readonly render: () => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  /** Runs exactly n updates now, then one render. For tests and captures. */
  step(n: number): void {
    for (let i = 0; i < n; i++) this.update(STEP);
    this.render();
  }

  private readonly tick = (time: number): void => {
    if (!this.running) return;
    // Clamp: a tab that slept must not replay seconds of simulation.
    this.acc += Math.min((time - this.last) / 1000, 0.1);
    this.last = time;
    if (this.paused) this.acc = 0;
    while (this.acc >= STEP) {
      this.update(STEP);
      this.acc -= STEP;
    }
    this.render();
    this.frameId = requestAnimationFrame(this.tick);
  };
}
