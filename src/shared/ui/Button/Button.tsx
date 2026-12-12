import { Slot } from '@radix-ui/react-slot'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/cn'

import { buttonVariants } from './button-variants'

type ButtonProps = Omit<ComponentProps<'button'>, 'type'> &
  VariantProps<typeof buttonVariants> & {
    /** 기본은 button(폼 안에서 의도치 않게 제출되지 않게). 폼 제출 버튼만 submit */
    type?: 'button' | 'submit'
    /** 자식 요소(예: 새 탭 링크 <a>)에 버튼 모양을 입힌다(Radix Slot). 링크를 button 으로 감싸지 않는다. */
    asChild?: boolean
  }

export function Button({
  variant,
  size,
  className,
  type = 'button',
  asChild = false,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className)
  if (asChild) return <Slot className={classes} {...props} />
  return type === 'submit' ? (
    <button type="submit" className={classes} {...props} />
  ) : (
    <button type="button" className={classes} {...props} />
  )
}
