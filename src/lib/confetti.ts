import confetti from 'canvas-confetti';

const GOLD_PALETTE = ['#d4af37', '#f5d87e', '#faf3e3', '#e5c158', '#ffffff', '#b88e22'];

export function clearConfetti(): void {
  confetti.reset();
}

export function fireCelebrationBurst(): void {
  confetti({
    particleCount: 70,
    spread: 75,
    origin: { y: 0.62 },
    colors: GOLD_PALETTE,
    scalar: 1.05,
  });
}

export function firePodiumFireworks(): () => void {
  let stopped = false;
  const timers: number[] = [];

  const shoot = (x: number, y: number, count: number) => {
    if (stopped) return;
    confetti({
      particleCount: count,
      spread: 85,
      startVelocity: 42,
      origin: { x, y },
      colors: GOLD_PALETTE,
    });
  };

  shoot(0.25, 0.55, 65);
  timers.push(window.setTimeout(() => shoot(0.75, 0.55, 65), 300));
  timers.push(window.setTimeout(() => shoot(0.5, 0.42, 95), 650));
  timers.push(window.setTimeout(() => shoot(0.2, 0.5, 50), 1300));
  timers.push(window.setTimeout(() => shoot(0.8, 0.5, 50), 1600));

  return () => {
    stopped = true;
    timers.forEach((id) => window.clearTimeout(id));
  };
}
