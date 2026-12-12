import { cva } from 'class-variance-authority'

/**
 * 버튼 변형(피그마 Elements).
 * - primary: 구매하기·검색하기(파란 바탕)
 * - secondary: 상세보기(밝은 회색 바탕)
 * - outline: 상세검색(회색 테두리)
 */
export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-1 rounded-button transition-colors disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-white hover:brightness-95',
        secondary: 'bg-light-gray text-fg-secondary hover:bg-gray/60',
        outline: 'border border-fg-subtitle text-fg-subtitle hover:bg-light-gray',
      },
      size: {
        sm: 'typo-body2 h-[35px] px-2.5',
        md: 'typo-body2 h-9 px-4',
        lg: 'typo-caption h-12 w-[115px]',
      },
    },
    defaultVariants: { variant: 'primary', size: 'lg' },
  },
)
