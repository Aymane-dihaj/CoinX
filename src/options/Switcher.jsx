

// TEMPORARY: compares versions of one part of the page. Delete it once one is chosen.
//
//   <Switcher accent="var(--brand)" options={{ 'Fill in': <FillIn />, Clocks: <Clocks />, Pong: <Pong /> }} />
//
// options  Keys are the names on the buttons. The first one is the default.
// accent   The site's main colour, any CSS colour or variable. Without it, the site's text colour is used.
// radius   Corner size of the site's buttons. 99 is a pill, 0 is square.
// bottom   Distance from the bottom of the screen; phones add 64 to clear corner buttons. Raise it if the bar covers something.
// param    Name in the URL. Comparing two parts of one page? Give each its own: param="hero".
// port     Must match wait-for-pick.mjs.
//
// Background, text colour and font are read from the page around it, and follow a dark mode switch.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

// In Vite use import.meta.env.DEV instead.
const DEV = import.meta.env.DEV || import.meta.env.VITE_SHOW_OPTIONS === '1'

// Any CSS colour (hex, hsl, oklch...) to [r, g, b, a].
function rgba(color) {
  const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  return [...context.getImageData(0, 0, 1, 1).data]
}
const light = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
const css = ([r, g, b]) => `rgb(${r},${g},${b})`
const readable = (on) => (contrast(on, [0, 0, 0]) > contrast(on, [255, 255, 255]) ? [15, 15, 15] : [255, 255, 255])
const mix = (a, b, amount) => a.map((v, i) => Math.round(v + (b[i] - v) * amount))

function readTheme(el, accent) {
  const style = getComputedStyle(el)
  let bg = null
  for (let node = el; node && !bg; node = node.parentElement) {
    const color = rgba(getComputedStyle(node).backgroundColor)
    if (color[3] > 200) bg = color
  }
  let text = rgba(style.color)
  bg ??= contrast(text, [255, 255, 255]) > 4.5 ? [255, 255, 255] : [15, 15, 15]
  if (contrast(text, bg) < 4.5) text = readable(bg)
  // Resolve variables where the switcher sits, since a theme can set them on any parent.
  const probe = document.createElement('i')
  probe.style.cssText = `display:none;color:${accent || css(text)}`
  el.append(probe)
  let main = rgba(getComputedStyle(probe).color)
  probe.remove()
  if (contrast(main, bg) < 1.5) main = text
  return { '--fr-bg': css(mix(bg, text, 0.06)), '--fr-field': css(bg), '--fr-line': css(mix(bg, text, 0.28)), '--fr-text': css(text), '--fr-main': css(main), '--fr-on': css(readable(main)), fontFamily: style.fontFamily }
}

const CSS = `
[data-fr],[data-fr] *{all:revert;box-sizing:border-box;font-size:14px;font-weight:500;line-height:1.4;font-family:inherit;color:inherit;letter-spacing:normal;text-transform:none}
[data-fr]{position:fixed;bottom:var(--fr-bottom);left:50%;transform:translateX(-50%);z-index:2147483000;width:max-content;max-width:calc(100vw - 24px);color:var(--fr-text);background:var(--fr-bg);border:1px solid var(--fr-line);border-radius:min(var(--fr-r),26px);box-shadow:0 8px 30px rgb(0 0 0/.25)}
[data-fr] .bar{display:flex;gap:4px;padding:4px}
[data-fr] .tabs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}
[data-fr] button{flex-shrink:0;min-height:40px;margin:0;padding:0 14px;border:0;border-radius:var(--fr-r);background:none;cursor:pointer;white-space:nowrap}
[data-fr] button:hover{background:var(--fr-line)}
[data-fr] [aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--fr-main)}
[data-fr] button.main,[data-fr] button.main:hover{background:var(--fr-main);color:var(--fr-on)}
[data-fr] button:disabled{opacity:.6;cursor:default}
[data-fr] :focus-visible{outline:2px solid var(--fr-text);outline-offset:2px}
[data-fr] form{display:block;margin:0;width:min(420px,calc(100vw - 26px));padding:16px 16px 12px}
[data-fr] label,[data-fr] p{display:block;margin:0 0 10px}
[data-fr] textarea{display:block;width:100%;min-height:84px;padding:10px 12px;resize:vertical;font-size:16px;font-weight:400;color:var(--fr-text);background:var(--fr-field);border:1px solid var(--fr-line);border-radius:min(var(--fr-r),12px)}
[data-fr] textarea::placeholder{color:var(--fr-text);opacity:.7}
[data-fr] .row{display:flex;gap:6px;margin-top:10px}
[data-fr] .row .main{margin-left:auto}
@media(max-width:640px){[data-fr]{bottom:calc(var(--fr-bottom) + 64px)}[data-fr] .tabs [aria-pressed=false] span{display:none}}
`

export default function Switcher({ options, accent, radius = 99, bottom = 16, param = 'option', port = 4777 }) {
  const names = Object.keys(options)
  const [active, setActive] = useState(0)
  const [theme, setTheme] = useState(null)
  const [step, setStep] = useState('look') // look, note, sending, sent, copy
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const wrap = useRef(null)
  const opener = useRef(null)

  // Read after mounting, so the server and the browser render the same thing first.
  // Visitors always get the first option: the URL only works while you are building.
  useEffect(() => {
    if (!DEV) return
    const i = Number(new URLSearchParams(location.search).get(param)) - 1
    if (names[i]) setActive(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param])

  useEffect(() => {
    if (!DEV) return
    const read = () => setTheme(readTheme(wrap.current, accent))
    read()
    const late = setTimeout(read, 600) // after a colour transition
    const observer = new MutationObserver(() => { read(); setTimeout(read, 600) })
    for (const el of [document.documentElement, document.body]) observer.observe(el, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-mode'] })
    const dark = matchMedia('(prefers-color-scheme: dark)')
    dark.addEventListener('change', read)
    return () => { clearTimeout(late); observer.disconnect(); dark.removeEventListener('change', read) }
  }, [accent])

  const pick = (i) => {
    setActive(i)
    const url = new URL(location.href)
    url.searchParams.set(param, i + 1)
    history.replaceState(history.state, '', url)
  }

  // Closing the form gives the focus back to the button that opened it.
  const opened = useRef(false)
  useEffect(() => {
    if (step === 'look' && opened.current) opener.current?.focus()
    opened.current = step !== 'look'
  }, [step])
  const close = () => setStep('look')

  const send = async (choice) => {
    const answer = { decision: param, choice, name: choice && names[choice - 1], note }
    setStep('sending')
    try {
      const response = await fetch(`http://127.0.0.1:${port}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(answer) })
      if (!response.ok) throw new Error()
      setMessage(choice ? `Sent. Claude is keeping ${choice}. ${answer.name}.` : 'Sent. Claude is making new ideas.')
      setStep('sent')
    } catch {
      setMessage(`${choice ? `${choice}. ${answer.name}` : 'None of these'}${note.trim() ? `. ${note.trim()}` : ''}`)
      setStep('copy')
    }
  }

  const busy = step === 'sending'

  return (
    <>
      {/* The key restarts the option, so its entrance animation plays on every switch. */}
      <div ref={wrap}><div key={active}>{options[names[active]]}</div></div>

      {DEV && theme && createPortal(
        <div data-fr="" role="group" aria-label={`Compare versions: ${param}`} style={{ ...theme, '--fr-r': `${radius}px`, '--fr-bottom': `${bottom}px` }} onKeyDown={(e) => e.key === 'Escape' && step !== 'look' && close()}>
          <style>{CSS}</style>

          {(step === 'note' || busy) && (
            <form onSubmit={(e) => { e.preventDefault(); send(active + 1) }}>
              <label htmlFor={`fr-${param}`}>Use {active + 1}. {names[active]}. Anything to change?</label>
              <textarea id={`fr-${param}`} autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional. For example: calmer colours, or mix it with 2" />
              <div className="row">
                <button type="button" disabled={busy} onClick={close}>Back</button>
                <button type="button" disabled={busy} onClick={() => send(null)}>None of these</button>
                <button type="submit" className="main" disabled={busy}>{busy ? 'Sending' : 'Send to Claude'}</button>
              </div>
            </form>
          )}

          {step === 'copy' && (
            <form onSubmit={(e) => { e.preventDefault(); navigator.clipboard?.writeText(message); close() }}>
              <label htmlFor={`fr-${param}`}>Claude isn&apos;t listening right now. Paste this in the chat:</label>
              <textarea id={`fr-${param}`} readOnly autoFocus value={message} onFocus={(e) => e.target.select()} />
              <div className="row">
                <button type="button" onClick={close}>Back</button>
                <button type="submit" className="main">Copy</button>
              </div>
            </form>
          )}

          <p role="status" style={step === 'sent' ? { margin: 0, padding: '14px 20px' } : { display: 'none' }}>{step === 'sent' && message}</p>

          {step === 'look' && (
            <div className="bar">
              <div className="tabs">
                {names.map((name, i) => (
                  <button key={name} type="button" aria-label={`${i + 1}. ${name}`} aria-pressed={i === active} onClick={() => pick(i)}>
                    {i + 1}<span>. {name}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="main" ref={opener} onClick={() => setStep('note')}>Use this</button>
            </div>
          )}
        </div>,
        document.body,
      )}
    </>
  )
}
