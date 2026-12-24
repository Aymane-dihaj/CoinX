import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

const buttonLook = {
  ink: 'bg-ink text-track',
  line: 'border-2 border-ink text-ink hover:bg-ink hover:text-track',
}
type Look = keyof typeof buttonLook
const base = 'inline-flex h-12 items-center justify-center gap-3 whitespace-nowrap px-5 font-bold transition-transform active:translate-y-0.5 motion-reduce:transition-none disabled:opacity-40'

export const Button = ({ look = 'ink', className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look }) =>
  <button type="button" className={cn(base, buttonLook[look], className)} {...props} />

export const ButtonLink = ({ look = 'ink', className, to, children }: { look?: Look; className?: string; to: string; children: ReactNode }) =>
  <Link to={to} className={cn(base, buttonLook[look], className)}>{children}</Link>

/** One choice out of a few. */
export function Segmented<T extends string | number>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full overflow-x-auto border-2 border-ink text-sm font-bold">
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={cn('h-11 shrink-0 px-4 -outline-offset-4', value === key ? 'bg-ink text-track' : 'hover:bg-under')}>{text}</button>
      ))}
    </div>
  )
}

export function Field({ label, hint, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className={cn('block text-sm font-semibold', className)}>
      {label}
      <input className="mt-1.5 block h-12 w-full border-2 border-ink bg-transparent px-3 text-lg font-bold tabular-nums placeholder:font-medium placeholder:text-ink-soft" {...props} />
      {hint && <span className="mt-1 block font-medium text-ink-soft">{hint}</span>}
    </label>
  )
}

/** The top of every page: one huge statement, one short explanation. */
export function Lead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pb-6 pt-2">
      <h1 className="headline min-w-0 text-[clamp(2.5rem,8.2vw,7.5rem)] [overflow-wrap:anywhere]">{title}</h1>
      {children && <div className="max-w-[36ch] text-base font-medium leading-snug md:pb-2 md:text-lg">{children}</div>}
    </div>
  )
}

export const SubHead = ({ children, className }: { children: ReactNode; className?: string }) =>
  <h2 className={cn('headline mt-14 text-3xl leading-none md:text-4xl', className)}>{children}</h2>

export function Facts({ items }: { items: (readonly [string, ReactNode])[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-8 md:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="border-t-2 border-ink py-3">
          <dt className="text-sm font-medium text-ink-soft">{label}</dt>
          <dd className="mt-0.5 text-xl font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export const CoinLogo = ({ src, size = 22 }: { src: string; size?: number }) =>
  <img src={src.replace('/large/', size > 32 ? '/large/' : '/small/')} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-full bg-white" style={{ width: size, height: size }} />
