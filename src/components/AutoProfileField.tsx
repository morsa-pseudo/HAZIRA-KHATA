import { useLayoutEffect, useRef } from 'react';

interface AutoProfileFieldProps {
  value: string;
  placeholder: string;
  autoFocus?: boolean;
  className?: string;
  onChange: (nextValue: string) => void;
}

/**
 * Multi-line field that stays tall enough (2 rows) to display long placeholder examples
 * when empty, and collapses to a vertically centered single-line feel when short text
 * is entered (growing automatically if typed text wraps onto more lines).
 */
export function AutoProfileField({
  value,
  placeholder,
  autoFocus = false,
  className,
  onChange,
}: AutoProfileFieldProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const isEmpty = value.length === 0;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (isEmpty) {
      el.style.height = '';
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.max(48, el.scrollHeight)}px`;
  }, [value, isEmpty]);

  return (
    <textarea
      ref={ref}
      rows={isEmpty ? 2 : 1}
      value={value}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.form?.requestSubmit();
        }
      }}
      placeholder={placeholder}
      className={
        className ??
        'mt-1.5 block w-full min-h-[48px] px-4 py-3 rounded-2xl bg-md-surface-container border border-md-outline-variant text-sm leading-6 text-md-on-surface placeholder:text-md-on-surface-variant/60 resize-none overflow-hidden'
      }
    />
  );
}
