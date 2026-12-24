import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  /** 칸 아래 작은 안내 (오류면 error) */
  hint?: ReactNode
  error?: ReactNode
  right?: ReactNode
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>

/** 이름표가 위에 붙은 큰 입력 칸. type="password"면 "보기" 버튼이 붙는다 */
export default function FormField({ label, value, onChange, hint, error, right, type = 'text', id, ...rest }: Props) {
  const [show, setShow] = useState(false)
  const autoId = useId()
  const inputId = id ?? autoId
  const isPassword = type === 'password'
  const noteId = `${inputId}-note`
  return (
    <div className="form-item">
      <label className="form-label" htmlFor={inputId}>
        {label}
      </label>
      <div className={`field${error ? ' field-err' : ''}`}>
        <input
          id={inputId}
          type={isPassword && show ? 'text' : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? noteId : undefined}
          {...rest}
        />
        {isPassword && (
          <button type="button" className="field-btn" onClick={() => setShow((s) => !s)} aria-pressed={show}>
            {show ? '숨기기' : '보기'}
          </button>
        )}
        {right}
      </div>
      {error ? (
        <div id={noteId} className="form-err" role="alert">
          {error}
        </div>
      ) : hint ? (
        <div id={noteId} className="form-hint">
          {hint}
        </div>
      ) : null}
    </div>
  )
}
