const SPARKLES = [
  { top: '8%', left: '12%', size: 6, delay: '0s', duration: '6.5s' },
  { top: '18%', left: '84%', size: 8, delay: '1.2s', duration: '7.2s' },
  { top: '34%', left: '6%', size: 5, delay: '2.1s', duration: '5.8s' },
  { top: '52%', left: '92%', size: 7, delay: '0.6s', duration: '8s' },
  { top: '72%', left: '16%', size: 6, delay: '1.8s', duration: '6.8s' },
  { top: '85%', left: '78%', size: 9, delay: '2.9s', duration: '7.5s' },
  { top: '26%', left: '48%', size: 4, delay: '3.4s', duration: '6.2s' },
  { top: '64%', left: '54%', size: 5, delay: '0.9s', duration: '7.8s' },
];

export function GoldSparkles() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[780px] h-[380px] rounded-full bg-[#d4af37]/10 blur-[120px]" />
      <div className="absolute bottom-0 right-0 w-[520px] h-[340px] rounded-full bg-[#e5c158]/8 blur-[120px]" />
      {SPARKLES.map((s, idx) => (
        <span
          key={idx}
          className="absolute rounded-full bg-[#f3dc92] animate-float-slow"
          style={{
            top: s.top,
            left: s.left,
            width: `${s.size}px`,
            height: `${s.size}px`,
            animationDelay: s.delay,
            animationDuration: s.duration,
            boxShadow: '0 0 12px rgba(243, 220, 146, 0.8)',
          }}
        />
      ))}
    </div>
  );
}
