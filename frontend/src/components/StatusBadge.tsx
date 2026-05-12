import type { EscrowStatus } from '@/lib/constants';
import { getStatusColor, getStatusLabel } from '@/lib/utils';

interface StatusBadgeProps {
  status: EscrowStatus;
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
}

const SIZE_CLASSES = {
  sm: { text: 'text-[10px]', px: 'px-2 py-0.5', dot: 'w-1.5 h-1.5' },
  md: { text: 'text-xs', px: 'px-2.5 py-1', dot: 'w-2 h-2' },
  lg: { text: 'text-sm', px: 'px-3 py-1.5', dot: 'w-2.5 h-2.5' },
};

export default function StatusBadge({ status, size = 'md', showDot = true }: StatusBadgeProps) {
  const color = getStatusColor(status);
  const label = getStatusLabel(status);
  const sizes = SIZE_CLASSES[size];
  const isPulsing = status === 'funded' || status === 'disputed';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-mono font-medium ${sizes.px} ${sizes.text}`}
      style={{
        color,
        background: `${color}18`,
        border: `1px solid ${color}35`,
      }}
    >
      {showDot && (
        <span
          className={`${sizes.dot} rounded-full flex-shrink-0 ${isPulsing ? 'animate-pulse-glow' : ''}`}
          style={{ background: color }}
        />
      )}
      {label}
    </span>
  );
}
