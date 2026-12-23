export interface OptionTheme {
  letter: string;
  bg: string;
  border: string;
  barBg: string;
  badgeBg: string;
}

/**
 * Refined celebratory jewel-tone answer palette that stays distinct,
 * colorblind-friendly (paired with unique shapes), and harmonious with Navy & Gold.
 */
export const OPTION_THEMES: [OptionTheme, OptionTheme, OptionTheme, OptionTheme] = [
  {
    letter: 'A',
    bg: 'bg-[#a62d3d] hover:bg-[#b83446]',
    border: 'border-[#e07b87]/40',
    barBg: 'bg-gradient-to-r from-[#a62d3d] to-[#d1475a]',
    badgeBg: 'bg-[#7d1d2b]',
  },
  {
    letter: 'B',
    bg: 'bg-[#1f558f] hover:bg-[#2664a6]',
    border: 'border-[#73aee8]/40',
    barBg: 'bg-gradient-to-r from-[#1f558f] to-[#3478c2]',
    badgeBg: 'bg-[#143a63]',
  },
  {
    letter: 'C',
    bg: 'bg-[#b57419] hover:bg-[#c98320]',
    border: 'border-[#f0c06c]/40',
    barBg: 'bg-gradient-to-r from-[#b57419] to-[#db962c]',
    badgeBg: 'bg-[#82510d]',
  },
  {
    letter: 'D',
    bg: 'bg-[#1e6e52] hover:bg-[#248060]',
    border: 'border-[#6ed1ae]/40',
    barBg: 'bg-gradient-to-r from-[#1e6e52] to-[#2c9670]',
    badgeBg: 'bg-[#134a37]',
  },
];

export function AnswerShape({ index, className = 'w-5 h-5' }: { index: number; className?: string }) {
  switch (index) {
    case 0:
      // Diamond
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2L22 12L12 22L2 12Z" />
        </svg>
      );
    case 1:
      // Circle
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
        </svg>
      );
    case 2:
      // Triangle
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 3L22 20H2Z" />
        </svg>
      );
    default:
      // Square
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="2.5" />
        </svg>
      );
  }
}
