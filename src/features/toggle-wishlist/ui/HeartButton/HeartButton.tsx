import { cn } from '@/shared/lib/cn'
import { Icon } from '@/shared/ui/Icon'

type Props = {
  pressed: boolean
  onToggle: () => void
  /** 무엇을 찜하는지(스크린 리더용) */
  label: string
}

/** 찜 하트(피그마 Icon). 찜하면 빨간 하트, 아니면 흰 테두리 하트. */
export function HeartButton({ pressed, onToggle, label }: Props) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={pressed ? `${label} 찜 해제` : `${label} 찜하기`}
      onClick={onToggle}
      className="flex size-6 items-center justify-center"
    >
      <Icon
        name="heart"
        size={24}
        fill={pressed ? 'currentColor' : 'none'}
        className={cn(pressed ? 'text-red' : 'text-white drop-shadow')}
      />
    </button>
  )
}
