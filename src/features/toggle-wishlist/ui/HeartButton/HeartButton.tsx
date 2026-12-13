import { cn } from '@/shared/lib/cn'
import { Icon } from '@/shared/ui/Icon'

type Props = {
  pressed: boolean
  onToggle: () => void
  /** 무엇을 찜하는지(스크린 리더용) */
  label: string
}

/**
 * 찜 하트(피그마 like/fill·like/line). 찜하면 빨간 하트, 아니면 회색 테두리 하트.
 * 표지 위에 얹히므로 밝은 표지에서도 보이게 얇은 그림자를 둘렀다.
 */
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
        name={pressed ? 'heart-fill' : 'heart-line'}
        size={24}
        className={cn('drop-shadow-[0_0_2px_rgb(0_0_0/0.45)]', pressed ? 'text-red' : 'text-gray')}
      />
    </button>
  )
}
