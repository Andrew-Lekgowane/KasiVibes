import React from 'react'

// ─── Shared classes ───────────────────────────────────────────────────────────

const baseInput =
  'w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-navy-900 shadow-sm transition-colors ' +
  'placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-water-400 focus:border-water-500 ' +
  'disabled:bg-gray-50 disabled:text-gray-400'

const errorBorder   = 'border-red-400 focus:ring-red-400'
const defaultBorder = 'border-water-100'

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <label htmlFor={htmlFor} className="text-sm font-semibold text-navy-900">
      {children}
    </label>
  )
}

function FieldError({ message }: { message: string }): React.JSX.Element {
  return <p className="text-xs text-red-500">{message}</p>
}

function FieldHelper({ message }: { message: string }): React.JSX.Element {
  return <p className="text-xs text-gray-500">{message}</p>
}

// ─── Input ───────────────────────────────────────────────────────────────────

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  helperText?: string
}

export function Input({ label, error, helperText, id, className = '', type, ...props }: InputProps): React.JSX.Element {
  const fieldId = id ?? label?.toLowerCase().replace(/\s+/g, '_')
  const [showPassword, setShowPassword] = React.useState(false)
  const isPassword = type === 'password'
  const inputType = isPassword && showPassword ? 'text' : type

  return (
    <div className="flex flex-col gap-1">
      {label && <FieldLabel htmlFor={fieldId}>{label}</FieldLabel>}
      <div className="relative">
        <input
          id={fieldId}
          type={inputType}
          className={[
            baseInput,
            isPassword ? 'pr-10' : '',
            error ? errorBorder : defaultBorder,
            className,
          ].join(' ')}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            disabled={props.disabled}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-gray-400 transition-colors hover:text-water-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {showPassword ? (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3l18 18M10.584 10.587A2 2 0 0012 14a2 2 0 001.414-3.414M9.88 4.25A10.64 10.64 0 0112 4c5.523 0 9.5 5 10 8-.18 1.08-.8 2.38-1.78 3.62M6.11 6.12C3.74 7.62 2.34 10.05 2 12c.5 3 4.477 8 10 8 1.68 0 3.21-.46 4.52-1.18" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15a3 3 0 100-6 3 3 0 000 6z" />
              </svg>
            )}
          </button>
        )}
      </div>
      {error      && <FieldError   message={error}      />}
      {helperText && !error && <FieldHelper message={helperText} />}
    </div>
  )
}

// ─── Textarea ────────────────────────────────────────────────────────────────

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

export function Textarea({ label, error, id, className = '', ...props }: TextareaProps): React.JSX.Element {
  const fieldId = id ?? label?.toLowerCase().replace(/\s+/g, '_')

  return (
    <div className="flex flex-col gap-1">
      {label && <FieldLabel htmlFor={fieldId}>{label}</FieldLabel>}
      <textarea
        id={fieldId}
        rows={3}
        className={[
          baseInput,
          'resize-none',
          error ? errorBorder : defaultBorder,
          className,
        ].join(' ')}
        {...props}
      />
      {error && <FieldError message={error} />}
    </div>
  )
}

// ─── Select (options-array variant) ──────────────────────────────────────────

export interface SelectOption {
  value: string | number
  label: string
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  options: SelectOption[]
}

export function Select({ label, error, id, options, className = '', ...props }: SelectProps): React.JSX.Element {
  const fieldId = id ?? label?.toLowerCase().replace(/\s+/g, '_')

  return (
    <div className="flex flex-col gap-1">
      {label && <FieldLabel htmlFor={fieldId}>{label}</FieldLabel>}
      <select
        id={fieldId}
        className={[baseInput, 'bg-white', error ? errorBorder : defaultBorder, className].join(' ')}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <FieldError message={error} />}
    </div>
  )
}

// ─── NativeSelect (children variant — for dynamic/nested options) ─────────────

interface NativeSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
}

export function NativeSelect({ label, error, id, className = '', children, ...props }: NativeSelectProps): React.JSX.Element {
  const fieldId = id ?? label?.toLowerCase().replace(/\s+/g, '_')

  return (
    <div className="flex flex-col gap-1">
      {label && <FieldLabel htmlFor={fieldId}>{label}</FieldLabel>}
      <select
        id={fieldId}
        className={[baseInput, 'bg-white', error ? errorBorder : defaultBorder, className].join(' ')}
        {...props}
      >
        {children}
      </select>
      {error && <FieldError message={error} />}
    </div>
  )
}

// ─── FormSection ─────────────────────────────────────────────────────────────

interface FormSectionProps {
  title: string
  children: React.ReactNode
}

export function FormSection({ title, children }: FormSectionProps): React.JSX.Element {
  return (
    <div className="pt-3 border-t border-gray-100 space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">{title}</p>
      {children}
    </div>
  )
}
