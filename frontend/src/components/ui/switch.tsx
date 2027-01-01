import { cn } from '@/lib/utils';

interface SwitchProps {
  checked: boolean;
  labelledBy: string;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ checked, labelledBy, disabled, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2', checked ? 'bg-green-600' : 'bg-gray-400 dark:bg-gray-600')}
    >
      <span className={cn('absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
    </button>
  );
}
