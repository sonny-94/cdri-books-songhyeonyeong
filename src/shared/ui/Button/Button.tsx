import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/cn'

import { buttonVariants } from './button-variants'

type ButtonProps = Omit<ComponentProps<'button'>, 'type'> &
  VariantProps<typeof buttonVariants> & {
    /** 기본은 button(폼 안에서 의도치 않게 제출되지 않게). 폼 제출 버튼만 submit */
    type?: 'button' | 'submit'
  }

export function Button({ variant, size, className, type = 'button', ...props }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className)
  return type === 'submit' ? (
    <button type="submit" className={classes} {...props} />
  ) : (
    <button type="button" className={classes} {...props} />
  )
}
