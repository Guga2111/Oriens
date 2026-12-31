import { forwardRef } from 'react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * A clickable row or tile: the `Button`, with its focus, keyboard and states, without the height, padding and alignment
 * of a label, because what goes inside is a composition of its own.
 */
export const SurfaceButton = forwardRef<HTMLButtonElement, Omit<ButtonProps, 'variant' | 'size'>>(({ className, ...props }, ref) => (
  <Button
    ref={ref}
    type="button"
    variant="ghost"
    className={cn(
      'block h-auto items-stretch justify-start gap-0 whitespace-normal p-0 text-left font-normal hover:no-underline focus-visible:ring-offset-0 max-md:min-w-0',
      className,
    )}
    {...props}
  />
));
SurfaceButton.displayName = 'SurfaceButton';
