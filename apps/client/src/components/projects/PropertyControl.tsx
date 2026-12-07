import { forwardRef, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { ChevronDown } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const propertyButtonVariants = cva('', {
  variants: {
    density: {
      default: '',
      compact:
        'h-6 flex-none gap-1 rounded-md border-border bg-transparent px-2 text-xs font-normal text-foreground max-md:min-h-0 max-md:min-w-0 hover:bg-accent [&_svg]:!size-3',
    },
  },
  defaultVariants: {
    density: 'default',
  },
});

export type PropertyDensity = NonNullable<VariantProps<typeof propertyButtonVariants>['density']>;

export interface PropertyButtonProps extends ButtonProps {
  density?: PropertyDensity;
}

export const PropertyButton = forwardRef<HTMLButtonElement, PropertyButtonProps>(function PropertyButton(
  { density = 'default', className, ...props },
  ref,
) {
  return (
    <Button
      {...props}
      ref={ref}
      type="button"
      variant="outline"
      size="sm"
      className={cn(propertyButtonVariants({ density }), className)}
    />
  );
});

interface PropertySelectProps<Value extends string> {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string; icon: ReactNode }[];
  disabled?: boolean;
  density?: PropertyDensity;
  onChange: (value: Value) => void;
}

export function PropertySelect<Value extends string>({
  label,
  value,
  options,
  disabled,
  density = 'default',
  onChange,
}: PropertySelectProps<Value>) {
  const selected = options.find(option => option.value === value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <PropertyButton
          density={density}
          disabled={disabled}
          aria-label={`${label}: ${selected?.label ?? value}`}
        >
          {selected?.icon}
          <span>{selected?.label ?? value}</span>
          {density === 'compact' && <ChevronDown aria-hidden className="ml-0.5 text-muted-foreground" />}
        </PropertyButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className={cn(
          'max-sm:[&_[role=menuitemradio]]:min-h-11',
          density === 'compact' && 'w-44',
        )}
      >
        <DropdownMenuRadioGroup value={value} onValueChange={next => {
          const option = options.find(item => item.value === next);
          if (option && option.value !== value) onChange(option.value);
        }}>
          {options.map(option => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              disabled={disabled}
              className={cn(density === 'compact' && 'gap-2 text-xs')}
            >
              {option.icon}{option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
