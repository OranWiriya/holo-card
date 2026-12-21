import jsQR from 'jsqr'

export type TicketData = {
  title: string
  date: string
  venue: string
  age: string
  count: string
  entrant: string
  order: string
  type: string
  price: string
  zone: string
  section: string
  seat: string
  brand: string
}

export const DEFAULT_TICKET: TicketData = {
  title: 'Live Music Festival',
  date: 'Mon, Apr 25 · 20:00',
  venue: 'Impact Arena',
  age: 'ไม่จำกัดอายุ',
  count: '1/3',
  entrant: 'TK1-234-567',
  order: 'A234567',
  type: 'Early Bird Standing A',
  price: '2,000',
  zone: 'A',
  section: '12',
  seat: 'B-24',
  brand: 'ชื่อผู้จัดงาน',
}

export const TICKET_KEYS = Object.keys(DEFAULT_TICKET) as (keyof TicketData)[]

const READ_PROMPT =
  'This is a photo or screenshot of an event e-ticket. Read its printed text and reply with only a JSON object whose string keys are: title (event name), date (date and time line), venue, age (age restriction note), count (page counter such as 1/3), entrant (entrant or ticket code), order (order number), type (ticket type name), price (amount only, no currency label), zone (zone name or letter), section (section or block), seat (seat number, with row if shown), brand (organizer or ticketing brand name). Copy text exactly as shown, keep its original language, and use "" for anything not visible. Do not read or describe the QR code.'

export function makePlaceholderQR(): string {
  const n = 25
  const s = 7
  let seed = 11
  let d = ''
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const f = (a: number, b: number) =>
    a === 0 || a === 6 || b === 0 || b === 6 || (a >= 2 && a <= 4 && b >= 2 && b <= 4)

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const ox = x < 8 ? 0 : x >= n - 8 ? n - 7 : -1
      const oy = y < 8 ? 0 : y >= n - 8 ? n - 7 : -1
      let on: boolean
      if (ox >= 0 && oy >= 0 && !(ox > 0 && oy > 0)) {
        const a = x - ox
        const b = y - oy
        on = a >= 0 && a < 7 && b >= 0 && b < 7 && f(a, b)
      } else {
        on = rnd() > 0.5
      }
      if (on) d += `M${x * s} ${y * s}h${s}v${s}h-${s}z`
    }
  }

  const w = n * s
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${w}" shape-rendering="crispEdges"><path d="${d}" fill="#111"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export const SPARKLE_MARK = (() => {
  const p =
    '<polygon points="38,48 199,245 120,249 37,146"/><polygon points="283,48 283,146 255,181 180,181"/>'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 600"><g fill="#fff"><g transform="scale(.8)">${p}</g><g transform="translate(350 300) scale(.8)">${p}</g></g></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
})()

function scaledCanvas(bmp: ImageBitmap, max: number) {
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k)
  c.height = Math.round(bmp.height * k)
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas context unavailable')
  ctx.drawImage(bmp, 0, 0, c.width, c.height)
  return { c, ctx, k }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

export async function cropQrFromImage(bmp: ImageBitmap): Promise<Blob | null> {
  const { c, ctx, k } = scaledCanvas(bmp, 1400)
  const imageData = ctx.getImageData(0, 0, c.width, c.height)
  const result = jsQR(imageData.data, c.width, c.height, { inversionAttempts: 'attemptBoth' })
  if (!result) return null

  const { topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner } = result.location
  const pts = [topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner]
  let x0 = Math.min(...pts.map((q) => q.x))
  let x1 = Math.max(...pts.map((q) => q.x))
  let y0 = Math.min(...pts.map((q) => q.y))
  let y1 = Math.max(...pts.map((q) => q.y))

  const margin = Math.max(x1 - x0, y1 - y0) * 0.09
  x0 = Math.max(0, x0 - margin)
  y0 = Math.max(0, y0 - margin)
  x1 = Math.min(c.width, x1 + margin)
  y1 = Math.min(c.height, y1 + margin)

  const sx = x0 / k
  const sy = y0 / k
  const sw = (x1 - x0) / k
  const sh = (y1 - y0) / k

  const out = document.createElement('canvas')
  out.width = Math.round(sw)
  out.height = Math.round(sh)
  const outCtx = out.getContext('2d')
  if (!outCtx) throw new Error('Canvas context unavailable')
  outCtx.drawImage(bmp, sx, sy, sw, sh, 0, 0, out.width, out.height)
  return toBlob(out, 'image/png')
}

export type ReadFieldsResult =
  | { fields: Partial<TicketData> }
  | { skip: 'unavailable' | 'empty' }

export async function readTicketFields(bmp: ImageBitmap): Promise<ReadFieldsResult> {
  const claude = (
    window as unknown as {
      claude?: {
        use?: (name: string) => Promise<{
          limits: () => Promise<{ images?: boolean } | null>
          json: (
            prompt: string,
            opts: { images: Blob[]; modelTier: string },
          ) => Promise<Record<string, unknown>>
        }>
      }
    }
  ).claude

  if (!claude?.use) return { skip: 'unavailable' }

  const sample = await claude.use('sample')
  const limits = await sample.limits()
  if (!limits?.images) return { skip: 'unavailable' }

  const blob = await toBlob(scaledCanvas(bmp, 1600).c, 'image/jpeg', 0.85)
  if (!blob) return { skip: 'empty' }

  const data = await sample.json(READ_PROMPT, { images: [blob], modelTier: 'default' })
  const out: Partial<TicketData> = {}
  let count = 0
  for (const key of TICKET_KEYS) {
    const value = data?.[key]
    const text = typeof value === 'string' ? value.trim().slice(0, 60) : ''
    out[key] = text
    if (text) count++
  }
  return count ? { fields: out } : { skip: 'empty' }
}
