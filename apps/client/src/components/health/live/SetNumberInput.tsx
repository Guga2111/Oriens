import { useRef, useState, type InputHTMLAttributes, type Ref } from 'react';
import { Input } from '@/components/ui/input';
import { toNumber } from '@/lib/health';
import { shake } from '@/lib/motion';
import { formatWeight } from '@/lib/workout';

interface SetNumberInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'max'> {
  inputRef?: Ref<HTMLInputElement>;
  value: number | null;
  /** What to show in the place of a value that does not exist yet. */
  offered?: number | null;
  min: number;
  max: number;
  integer?: boolean;
  onValue: (value: number | null) => void;
  onReject: (kept: number | null) => void;
  /** Left the field: what was typed can go. */
  onLeave: () => void;
}

/**
 * A number of a set, with a decimal comma. Erasing it does not zero the set: the last value stays as the placeholder and
 * comes back on leaving. One out of the range gives back what was there before, and says so through `onReject`.
 */
export function SetNumberInput({ inputRef, value, offered = null, min, max, integer = false, onValue, onReject, onLeave, onFocus, ...props }: SetNumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const before = useRef(value);
  // Two decimal places, as the API keeps them.
  const isValid = (number: number) => number >= min && number <= max && (integer ? Number.isInteger(number) : Math.round(number * 100) / 100 === number);
  const text = value === null ? '' : formatWeight(value).replace(/\./g, '');
  return (
    <Input
      {...props}
      ref={inputRef}
      type="text"
      autoComplete="off"
      inputMode={integer ? 'numeric' : 'decimal'}
      enterKeyHint="done"
      placeholder={text || (offered === null ? '' : formatWeight(offered))}
      value={draft ?? text}
      aria-invalid={draft !== null && draft.trim() !== '' && !isValid(toNumber(draft))}
      onChange={event => {
        const next = event.target.value;
        setDraft(next);
        const number = toNumber(next);
        if (isValid(number)) { onValue(number); return; }
        // Without this, typing "1000" would keep the "100" on the way.
        onValue(before.current);
        if (next.trim() === '') return;
        onReject(before.current);
        shake(event.currentTarget);
      }}
      onFocus={event => { before.current = value; onFocus?.(event); }}
      onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
      onBlur={() => { setDraft(null); onLeave(); }}
    />
  );
}
