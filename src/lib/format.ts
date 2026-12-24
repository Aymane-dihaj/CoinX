const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const cents = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const small = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4 })
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })

export const plainPrice = (n: number) => (n >= 10_000 ? whole : n >= 1 ? cents : small).format(n)
export const price = (n: number) => `$${plainPrice(n)}`
export const money = (n: number) => `$${compact.format(n)}`
/** An amount of dollars that can be negative, with its sign. */
export const signedMoney = (n: number) => {
  const text = (Math.abs(n) >= 10_000 ? whole : cents).format(Math.abs(n))
  return text === '0.00' ? '$0.00' : `${n < 0 ? '-' : '+'}$${text}`
}
export const dollars = (n: number) => `$${(n >= 10_000 ? whole : cents).format(n)}`
export const quantity = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 }).format(n)
export const percent = (n: number, digits = 1) => {
  const text = Math.abs(n).toFixed(digits)
  return Number(text) === 0 ? `${text}%` : `${n > 0 ? '+' : '-'}${text}%`
}
export const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
