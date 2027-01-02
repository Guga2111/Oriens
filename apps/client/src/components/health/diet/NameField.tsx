import { forwardRef } from 'react';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { MAX_NAME } from '@/lib/diet';

/** The name of a plan or of a saved meal. `missing` is what to say when it is empty, once the person tried to save. */
export const NameField = forwardRef<HTMLInputElement, { id: string; label: string; value: string; placeholder: string; missing: string | false; onChange: (name: string) => void }>(
  ({ id, label, value, placeholder, missing, onChange }, ref) => {
    const error = !value.trim() && missing;
    return (
      <Field data-invalid={Boolean(error)}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input ref={ref} id={id} value={value} maxLength={MAX_NAME} placeholder={placeholder} autoComplete="off" onChange={event => onChange(event.target.value)}
          aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
        {error && <FieldError id={`${id}-error`} className="text-xs text-now">{error}</FieldError>}
      </Field>
    );
  },
);
NameField.displayName = 'NameField';
