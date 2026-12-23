import { useColors } from '@/theme';

import { Icon } from './icon';

/** Trailing checkmark for rows that act like radio buttons. */
export function Check({ on }: { on: boolean }) {
  const c = useColors();
  return on ? <Icon sf="checkmark" md="check" size={16} color={c.accent} weight="bold" /> : null;
}
