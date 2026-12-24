import { useEffect, useRef, type ReactNode } from 'react'
import Icon from './Icon'

/** 지금 떠 있는 창들. 겹쳐 뜨면 맨 위 창만 키보드에 반응하고, 다 닫혀야 뒤 화면이 다시 움직임 */
const openBoxes: HTMLElement[] = []

/**
 * 시트·모달·처음 이용 안내가 함께 쓰는 바탕: 뒤 화면 스크롤을 멈추고, 화면 읽기·키보드 초점을 창 안에 두고,
 * Esc로 닫고, 닫으면 눌렀던 버튼으로 초점을 돌려 줌. onClose가 없으면 꼭 답해야 하는 창
 */
export function Overlay({
  className,
  role = 'dialog',
  label,
  labelledBy,
  onClose,
  children,
}: {
  className: string
  role?: 'dialog' | 'alertdialog'
  label?: string
  labelledBy?: string
  onClose?: () => void
  children: ReactNode
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    const box = boxRef.current!
    const opener = document.activeElement as HTMLElement | null
    openBoxes.push(box)
    document.body.style.overflow = 'hidden'
    box.focus()

    const onKey = (e: KeyboardEvent) => {
      if (openBoxes.at(-1) !== box) return
      if (e.key === 'Escape') closeRef.current?.()
      if (e.key !== 'Tab') return
      const items = box.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled)')
      if (items.length === 0) return e.preventDefault()
      const first = items[0]
      const last = items[items.length - 1]
      const now = document.activeElement
      if (e.shiftKey && (now === first || now === box)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && now === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      openBoxes.splice(openBoxes.indexOf(box), 1)
      if (openBoxes.length === 0) document.body.style.overflow = ''
      opener?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <div className="overlay">
      <div className="dim" onClick={onClose} />
      <div ref={boxRef} className={`${className} anim-in`} role={role} aria-modal aria-label={label} aria-labelledby={labelledBy} tabIndex={-1}>
        {children}
      </div>
    </div>
  )
}

/** 아래에서 올라오는 시트 (시안 02·09·10) */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Overlay className="sheet" label={title} onClose={onClose}>
      <div className="grab" />
      <div className="sheet-h">
        {title}
        <button className="x" onClick={onClose} aria-label="닫기">
          <Icon name="close" size={22} />
        </button>
      </div>
      {children}
    </Overlay>
  )
}

/** 아직 준비 중인 기능을 눌렀을 때: 무엇이 안 되는지와 대신 할 일을 알려 줌 */
export function SoonSheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <SoonPill />
      <div style={{ fontSize: 18, fontWeight: 700, margin: '12px 0 18px', lineHeight: 1.5 }}>{children}</div>
      <button className="btn btn-pink" onClick={onClose}>
        알겠어요
      </button>
    </Sheet>
  )
}

export function SoonPill() {
  return <span className="pill pill-soon">준비 중</span>
}

/** 가운데 모달 (시안 05·12) */
export function Modal({ label, children, onClose }: { label: string; children: ReactNode; onClose?: () => void }) {
  return (
    <Overlay className="modal" role="alertdialog" label={label} onClose={onClose}>
      {children}
    </Overlay>
  )
}

/** 되묻는 창: 제목은 질문, 버튼은 할 일 그대로 ("요청 취소하기") */
export function ConfirmModal({
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string
  children?: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal label={title} onClose={onClose}>
      <h3>{title}</h3>
      <p>{children}</p>
      <button className="btn btn-pink" onClick={onConfirm}>
        {confirmLabel}
      </button>
      <button className="btn btn-ghost" onClick={onClose}>
        닫기
      </button>
    </Modal>
  )
}
