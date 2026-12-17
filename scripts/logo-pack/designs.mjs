// Original designs for the /try logo pack. Each `draw` returns { w, h, body } (SVG markup without <svg>).
// Phrases are common sayings or public-domain quotes; no brands, real people or copied artwork.
// Category = folder in app/assets/logo-pack (the NN- prefix only sets the order).

const C = {
  ink: '#0B0B0B',
  char: '#161616',
  red: '#C8102E',
  bright: '#E3242B',
  bone: '#EDE6DA',
  gold: '#C9A24B',
  grey: '#8C8C8C',
  olive: '#1C1B15',
}

// Ink of the transparent designs. The SVG root sets color="#0B0B0B"; the /try page swaps it for white
// on dark products, so the same file works on every colour.
const INK = 'currentColor'

const W = 900
const H = 1200
const deg = a => (a * Math.PI) / 180
const pt = (cx, cy, r, a) => [cx + r * Math.sin(deg(a)), cy - r * Math.cos(deg(a))] // a: 0 = top, clockwise

const arcPath = (cx, cy, r, a1, a2) => {
  const [x1, y1] = pt(cx, cy, r, a1)
  const [x2, y2] = pt(cx, cy, r, a2)
  const large = Math.abs(a2 - a1) > 180 ? 1 : 0
  const sweep = a2 > a1 ? 1 : 0
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 ${large} ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)}`
}

/** Two laurel branches meeting at the bottom. */
const laurel = (cx, cy, R, color, leaf = 34) => {
  let out = ''
  for (const side of [-1, 1]) {
    const from = 180 + side * 12
    const to = 180 + side * 150
    out += `<path d="${arcPath(cx, cy, R, Math.min(from, to), Math.max(from, to))}" stroke="${color}" stroke-width="5" fill="none"/>`
    const n = 11
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * (i + 0.5)) / n
      const s = leaf * (1 - i * 0.035)
      for (const off of [-1, 1]) {
        const [x, y] = pt(cx, cy, R + off * s * 0.42, a)
        const rot = a + 90 * side + off * side * -28 // leaf points along the branch, towards its tip
        out += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${s.toFixed(1)}" ry="${(s * 0.36).toFixed(1)}" fill="${color}" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`
      }
    }
  }
  return out
}

const rule = (x1, y, x2, color, w = 3) => `<rect x="${Math.min(x1, x2)}" y="${y - w / 2}" width="${Math.abs(x2 - x1)}" height="${w}" fill="${color}"/>`

export const DESIGNS = [
  // ───────────── Philosophy ─────────────
  {
    category: '01-philosophy', file: '01-memento-mori',
    draw: ({ T, poster }) => ({
      w: W, h: H,
      body: poster(W, H, C.ink)
        + laurel(450, 560, 300, C.gold)
        + T('MEMENTO', { font: 'pf900', size: 128, x: 450, y: 545, fill: C.bone, maxW: 440, ls: 0.02 })
        + T('MORI', { font: 'pf900', size: 150, x: 450, y: 690, fill: C.bone, ls: 0.06 })
        + T('REMEMBER YOU WILL DIE', { font: 'oswald300', size: 30, x: 450, y: 1010, fill: C.grey, ls: 0.4 }),
    }),
  },
  {
    category: '01-philosophy', file: '02-amor-fati',
    draw: ({ T }) => ({
      w: 1000, h: 640,
      body: T('Amor', { font: 'pf700i', size: 230, x: 470, y: 250, fill: INK })
        + T('Fati', { font: 'pf700i', size: 230, x: 560, y: 470, fill: C.red })
        + rule(140, 540, 860, INK, 4)
        + T('LOVE YOUR FATE', { font: 'oswald500', size: 40, x: 500, y: 610, fill: INK, ls: 0.5 }),
    }),
  },
  {
    category: '01-philosophy', file: '03-veni-vidi-vici',
    draw: ({ T, poster }) => {
      const rows = [['VENI', 'I came', 140], ['VIDI', 'I saw', 260], ['VICI', 'I conquered', 120]]
      let body = poster(W, H, C.ink, 'rgba(200,16,46,0.18)')
      rows.forEach(([big, small, x], i) => {
        const y = 470 + i * 260
        body += T(big, { font: 'anton', size: 300, x, y, anchor: 'start', fill: C.bright })
        body += `<rect x="${x + 40}" y="${y - 170}" width="${small.length * 17 + 36}" height="46" fill="${C.bone}"/>`
        body += T(small, { font: 'oswald500', size: 30, x: x + 58, y: y - 136, anchor: 'start', fill: C.ink })
      })
      return { w: W, h: H, body }
    },
  },
  {
    category: '01-philosophy', file: '04-the-way',
    draw: ({ T, poster }) => ({
      w: W, h: H,
      body: poster(W, H, C.char)
        + T('MARCUS AURELIUS', { font: 'oswald500', size: 30, x: 450, y: 250, fill: C.gold, ls: 0.45 })
        + rule(390, 290, 510, C.gold)
        + ['WHAT STANDS', 'IN THE WAY', 'BECOMES'].map((l, i) =>
          T(l, { font: 'pf900', size: 112, x: 450, y: 470 + i * 140, fill: C.bone, maxW: 760 })).join('')
        + T('THE WAY.', { font: 'pf900', size: 150, x: 450, y: 930, fill: C.bright, maxW: 760 }),
    }),
  },
  {
    category: '01-philosophy', file: '05-seneca',
    draw: ({ T }) => ({
      w: 1000, h: 760,
      body: ['We suffer more', 'in imagination', 'than in reality.'].map((l, i) =>
        T(l, { font: 'pf400i', size: 118, x: 500, y: 170 + i * 165, fill: INK, maxW: 940 })).join('')
        + rule(420, 620, 580, C.red, 5)
        + T('SENECA', { font: 'oswald500', size: 44, x: 500, y: 710, fill: C.red, ls: 0.6 }),
    }),
  },
  {
    category: '01-philosophy', file: '06-master-of-himself',
    draw: ({ T, poster }) => ({
      w: W, h: H,
      body: poster(W, H, C.ink)
        + ['NO MAN IS FREE', 'WHO IS NOT', 'MASTER OF'].map((l, i) =>
          T(l, { font: 'oswald700', size: 110, x: 450, y: 450 + i * 150, fill: C.bone, maxW: 740, ls: 0.04 })).join('')
        + T('HIMSELF.', { font: 'oswald700', size: 150, x: 450, y: 940, fill: C.bright, maxW: 740, ls: 0.04 })
        + T('EPICTETUS', { font: 'oswald300', size: 32, x: 450, y: 1070, fill: C.grey, ls: 0.6 }),
    }),
  },
  {
    category: '01-philosophy', file: '07-stoic-column',
    draw: ({ T }) => {
      const c = INK
      let col = ''
      col += `<rect x="290" y="70" width="420" height="34" fill="${c}"/>`
      col += `<rect x="320" y="104" width="360" height="40" fill="${c}"/>`
      for (const x of [300, 700]) {
        col += `<circle cx="${x}" cy="130" r="38" fill="${c}"/><circle cx="${x}" cy="130" r="16" fill="#fff"/>`
      }
      for (let i = 0; i < 6; i++) col += `<rect x="${350 + i * 52}" y="160" width="36" height="440" rx="6" fill="${c}"/>`
      col += `<rect x="320" y="612" width="360" height="30" fill="${c}"/><rect x="280" y="652" width="440" height="36" fill="${c}"/>`
      return {
        w: 1000, h: 980,
        body: col + T('STOIC', { font: 'anton', size: 230, x: 500, y: 940, fill: C.red, ls: 0.12 }),
      }
    },
  },

  // ───────────── Cars ─────────────
  {
    category: '02-cars', file: '01-coupe',
    draw: ({ T }) => {
      const body = 'M80 360C80 330 100 318 140 312L300 290C360 240 420 205 520 200C610 196 680 215 760 262L880 282C920 288 940 305 940 335L940 362C940 372 932 378 922 378L862 378A72 72 0 0 0 718 378L302 378A72 72 0 0 0 158 378L96 378C86 378 80 372 80 360Z'
      const glass = 'M338 288C388 250 436 230 515 226C580 224 628 236 684 262Z'
      let lines = ''
      for (let i = 0; i < 5; i++) lines += `<rect x="${-120 + i * 26}" y="${250 + i * 26}" width="${160 - i * 14}" height="10" rx="5" fill="${C.red}"/>`
      const wheel = x => `<circle cx="${x}" cy="378" r="60" fill="${INK}"/><circle cx="${x}" cy="378" r="36" fill="#9A9A9A"/><circle cx="${x}" cy="378" r="12" fill="${INK}"/>`
      return {
        w: 1160, h: 640,
        body: `<g transform="translate(150 0)">${lines}<path d="${body}" fill="${INK}"/><path d="${glass}" fill="#BDBDBD"/>`
          + `<rect x="900" y="300" width="34" height="14" rx="6" fill="${C.bright}"/>${wheel(230)}${wheel(790)}</g>`
          + T('DRIVEN', { font: 'anton', size: 170, x: 580, y: 610, fill: INK, ls: 0.18 }),
      }
    },
  },
  {
    category: '02-cars', file: '02-night-drive',
    draw: ({ T, poster }) => {
      const trails = [
        ['M-50 760C200 700 420 690 950 640', 18],
        ['M-50 820C260 760 460 760 950 720', 12],
        ['M-50 700C180 660 380 640 950 590', 8],
      ]
      let glow = ''
      let core = ''
      trails.forEach(([d, w]) => {
        glow += `<path d="${d}" stroke="${C.bright}" stroke-width="${w * 2.4}" fill="none" stroke-linecap="round" opacity="0.8" filter="url(#blur)"/>`
        core += `<path d="${d}" stroke="#FFB3A8" stroke-width="${w / 3}" fill="none" stroke-linecap="round"/>`
      })
      return {
        w: W, h: H,
        body: poster(W, H, '#08080A', 'rgba(227,36,43,0.10)')
          + '<defs><filter id="blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="10"/></filter></defs>'
          + glow + core
          + T('NIGHT', { font: 'bebas', size: 230, x: 450, y: 380, fill: C.bone, ls: 0.12 })
          + T('DRIVE', { font: 'bebas', size: 230, x: 450, y: 560, fill: C.bone, ls: 0.12 })
          + T('00:00 — 04:00', { font: 'oswald300', size: 36, x: 450, y: 1040, fill: C.grey, ls: 0.5 }),
      }
    },
  },
  {
    category: '02-cars', file: '03-redline',
    draw: ({ T, poster }) => {
      const cx = 450
      const cy = 560
      const R = 290
      const ang = v => -135 + (v / 8) * 270
      let g = `<path d="${arcPath(cx, cy, R, ang(0), ang(6.5))}" stroke="${C.bone}" stroke-width="6" fill="none"/>`
      g += `<path d="${arcPath(cx, cy, R - 14, ang(6.5), ang(8))}" stroke="${C.bright}" stroke-width="34" fill="none"/>`
      for (let v = 0; v <= 8; v += 0.5) {
        const major = v % 1 === 0
        const [x1, y1] = pt(cx, cy, R, ang(v))
        const [x2, y2] = pt(cx, cy, R - (major ? 50 : 26), ang(v))
        g += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${v >= 6.5 ? C.bright : C.bone}" stroke-width="${major ? 8 : 4}"/>`
        if (major) {
          const [tx, ty] = pt(cx, cy, R - 92, ang(v))
          g += T(String(v), { font: 'bebas', size: 64, x: tx, y: ty + 22, fill: v >= 7 ? C.bright : C.bone })
        }
      }
      const [nx, ny] = pt(cx, cy, R - 40, ang(7.4))
      const [bx1, by1] = pt(cx, cy, 16, ang(7.4) - 90)
      const [bx2, by2] = pt(cx, cy, 16, ang(7.4) + 90)
      g += `<path d="M${bx1.toFixed(1)} ${by1.toFixed(1)}L${nx.toFixed(1)} ${ny.toFixed(1)}L${bx2.toFixed(1)} ${by2.toFixed(1)}Z" fill="${C.bright}"/>`
      g += `<circle cx="${cx}" cy="${cy}" r="34" fill="${C.bone}"/><circle cx="${cx}" cy="${cy}" r="14" fill="${C.ink}"/>`
      return {
        w: W, h: H,
        body: poster(W, H, C.ink) + g
          + T('x1000 RPM', { font: 'oswald300', size: 30, x: cx, y: cy + 120, fill: C.grey, ls: 0.3 })
          + T('REDLINE', { font: 'anton', size: 190, x: 450, y: 1040, fill: C.bone, ls: 0.08 }),
      }
    },
  },
  {
    category: '02-cars', file: '04-born-to-drive',
    draw: ({ T, arcText }) => {
      const cx = 500
      const cy = 500
      let wheel = `<circle cx="${cx}" cy="${cy}" r="150" fill="none" stroke="${INK}" stroke-width="34"/>`
      wheel += `<circle cx="${cx}" cy="${cy}" r="48" fill="${C.red}"/>`
      for (const a of [90, 180, 270]) {
        const [x, y] = pt(cx, cy, 150, a)
        wheel += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${INK}" stroke-width="30" stroke-linecap="round"/>`
      }
      return {
        w: 1000, h: 1000,
        body: `<circle cx="${cx}" cy="${cy}" r="470" fill="none" stroke="${INK}" stroke-width="16"/>`
          + `<circle cx="${cx}" cy="${cy}" r="320" fill="none" stroke="${INK}" stroke-width="6"/>`
          + arcText('BORN TO DRIVE', { font: 'anton', size: 104, cx, cy, r: 350, angle: 0, fill: INK, ls: 0.12 })
          + arcText('•  FULL SPEED AHEAD  •', { font: 'oswald500', size: 50, cx, cy, r: 340, angle: 180, fill: C.red, ls: 0.12, bottom: true })
          + wheel,
      }
    },
  },
  {
    category: '02-cars', file: '05-full-throttle',
    draw: ({ T }) => {
      let flag = ''
      const s = 56
      for (let r = 0; r < 3; r++) for (let c = 0; c < 16; c++) {
        if ((r + c) % 2 === 0) flag += `<rect x="${60 + c * s}" y="${60 + r * s}" width="${s}" height="${s}" fill="${INK}"/>`
      }
      return {
        w: 1020, h: 700,
        body: `<g transform="skewX(-14) translate(60 0)">${flag}</g>`
          + T('FULL', { font: 'anton', size: 250, x: 510, y: 470, fill: INK, ls: 0.06, transform: 'skewX(-10) translate(80 0)' })
          + T('THROTTLE', { font: 'anton', size: 170, x: 510, y: 660, fill: C.red, ls: 0.04, maxW: 900, transform: 'skewX(-10) translate(110 0)' }),
      }
    },
  },
  {
    category: '02-cars', file: '06-piston-wings',
    draw: ({ T }) => {
      const c = INK
      let p = `<rect x="440" y="120" width="120" height="44" rx="16" fill="${c}"/>`
      p += `<rect x="440" y="174" width="120" height="14" fill="${c}"/><rect x="440" y="198" width="120" height="14" fill="${c}"/>`
      p += `<rect x="440" y="222" width="120" height="80" fill="${c}"/>`
      p += `<circle cx="500" cy="262" r="16" fill="#fff"/>`
      p += `<path d="M478 300L522 300L540 470L460 470Z" fill="${c}"/><circle cx="500" cy="490" r="42" fill="${c}"/><circle cx="500" cy="490" r="18" fill="#fff"/>`
      let wings = ''
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const len = 330 - i * 52
          const y = 200 + i * 48
          const x = side < 0 ? 420 - len : 580
          wings += `<rect x="${x}" y="${y}" width="${len}" height="34" rx="17" fill="${i === 0 ? C.red : c}" transform="rotate(${side * -8} ${side < 0 ? 420 : 580} ${y})"/>`
        }
      }
      return {
        w: 1000, h: 760,
        body: wings + p
          + `<mask id="plate"><rect x="250" y="580" width="500" height="120" rx="12" fill="#fff"/>${T('GARAGE', { font: 'anton', size: 96, x: 500, y: 680, fill: '#000', ls: 0.3 })}</mask>`
          + `<rect x="250" y="580" width="500" height="120" rx="12" fill="${c}" mask="url(#plate)"/>`,
      }
    },
  },

  // ───────────── Text (transparent, type only) ─────────────
  {
    category: '03-text', file: '01-win',
    draw: ({ T }) => ({
      w: 1000, h: 800,
      body: T('WIN', { font: 'anton', size: 560, x: 500, y: 600, fill: INK, ls: 0.02 })
        + rule(380, 660, 620, C.red, 12)
        + T('NOTHING ELSE', { font: 'oswald300', size: 46, x: 500, y: 770, fill: INK, ls: 0.6 }),
    }),
  },
  {
    category: '03-text', file: '02-ego-definition',
    draw: ({ T }) => ({
      w: 1100, h: 820,
      body: T('EGO', { font: 'oswald700', size: 240, x: 60, y: 240, anchor: 'start', fill: INK, ls: 0.02 })
        + T('[e·go]', { font: 'oswald300', size: 64, x: 64, y: 340, anchor: 'start', fill: INK })
        + ['The loud voice in your head', 'that takes credit for the wins', 'and blames everyone else', 'for the losses.'].map((l, i) =>
          T(l, { font: 'oswald500', size: 78, x: 64, y: 470 + i * 100, anchor: 'start', fill: INK, maxW: 980 })).join(''),
    }),
  },
  {
    category: '03-text', file: '03-dominate',
    draw: ({ T }) => ({
      w: 1100, h: 480,
      body: T('DOMINATE', { font: 'pf900', size: 220, x: 550, y: 260, fill: INK, maxW: 1040, ls: 0.03 })
        + rule(470, 330, 630, C.red, 6)
        + T('NO DAYS OFF', { font: 'oswald300', size: 52, x: 550, y: 440, fill: INK, ls: 0.5 }),
    }),
  },
  {
    category: '03-text', file: '04-brick-by-brick',
    draw: ({ T }) => ({
      w: 1100, h: 420,
      body: T('I BUILT IT MYSELF', { font: 'oswald300', size: 50, x: 550, y: 110, fill: INK, ls: 0.6 })
        + T('BRICK BY BRICK', { font: 'pf700', size: 150, x: 550, y: 330, fill: INK, maxW: 1040, ls: 0.06 })
        + rule(470, 385, 630, C.red, 6),
    }),
  },
  {
    category: '03-text', file: '05-whatever-it-takes',
    draw: ({ T }) => ({
      w: 1000, h: 560,
      body: T('whatever', { font: 'pf700i', size: 190, x: 500, y: 210, fill: C.red })
        + T('IT TAKES', { font: 'anton', size: 270, x: 500, y: 510, fill: INK, ls: 0.04, maxW: 940 }),
    }),
  },
  {
    category: '03-text', file: '06-own-enemy',
    draw: ({ T }) => ({
      w: 1000, h: 640,
      body: T('“YOU”', { font: 'pf900', size: 170, x: 500, y: 170, fill: C.red })
        + ['ARE YOUR', 'OWN ENEMY'].map((l, i) =>
          T(l, { font: 'pf900', size: 170, x: 500, y: 380 + i * 200, fill: INK, maxW: 940 })).join(''),
    }),
  },
  {
    category: '03-text', file: '07-focus',
    draw: ({ T, measure }) => {
      const size = 380
      const w = measure('FOCUS', { font: 'bebas', size, ls: 0.06 })
      return {
        w: 1000, h: 460,
        body: T('FOCUS', { font: 'bebas', size, x: 476, y: 400, fill: INK, ls: 0.06 })
          + `<rect x="${(476 + w / 2 + 14).toFixed(1)}" y="340" width="60" height="60" fill="${C.red}"/>`,
      }
    },
  },
  {
    category: '03-text', file: '08-stay-hungry',
    draw: ({ T }) => ({
      w: 1000, h: 700,
      body: T('STAY', { font: 'anton', size: 150, x: 500, y: 170, fill: INK, ls: 0.3 })
        + T('HUNGRY', { font: 'anton', size: 340, x: 500, y: 540, fill: C.red, maxW: 940 })
        + T('NEVER SATISFIED', { font: 'oswald300', size: 50, x: 500, y: 660, fill: INK, ls: 0.5 }),
    }),
  },
  {
    category: '03-text', file: '09-discipline-definition',
    draw: ({ T }) => ({
      w: 1100, h: 720,
      body: T('DISCIPLINE', { font: 'oswald700', size: 200, x: 60, y: 210, anchor: 'start', fill: INK, maxW: 980, ls: 0.02 })
        + T('[dis·ci·pline]', { font: 'oswald300', size: 64, x: 64, y: 310, anchor: 'start', fill: INK })
        + ['Doing what needs to be done,', 'even when you don’t feel', 'like doing it.'].map((l, i) =>
          T(l, { font: 'oswald500', size: 80, x: 64, y: 450 + i * 104, anchor: 'start', fill: INK, maxW: 980 })).join(''),
    }),
  },
  {
    category: '03-text', file: '10-mindset',
    draw: ({ T }) => ({
      w: 1000, h: 520,
      body: T('MINDSET', { font: 'anton', size: 300, x: 500, y: 330, fill: INK, ls: 0.04, maxW: 940 })
        + T('IS EVERYTHING', { font: 'oswald500', size: 72, x: 500, y: 470, fill: C.red, ls: 0.45, maxW: 900 }),
    }),
  },

  // ───────────── Business ─────────────
  {
    category: '04-business', file: '01-built-not-given',
    draw: ({ T, poster }) => ({
      w: W, h: H,
      body: poster(W, H, C.ink)
        + T('BUILT', { font: 'anton', size: 300, x: 450, y: 540, fill: C.bone, ls: 0.04 })
        + T('NOT', { font: 'oswald500', size: 70, x: 450, y: 650, fill: C.bright, ls: 0.6 })
        + T('GIVEN', { font: 'anton', size: 300, x: 450, y: 960, fill: C.bone, ls: 0.04 }),
    }),
  },
  {
    category: '04-business', file: '02-work-in-silence',
    draw: ({ T }) => ({
      w: 1000, h: 460,
      body: T('WORK IN', { font: 'oswald700', size: 170, x: 500, y: 170, fill: INK, ls: 0.12 })
        + T('SILENCE', { font: 'oswald700', size: 170, x: 500, y: 340, fill: INK, ls: 0.12 })
        + T('LET SUCCESS MAKE THE NOISE', { font: 'oswald300', size: 40, x: 500, y: 430, fill: C.red, ls: 0.25, maxW: 900 }),
    }),
  },
  {
    category: '04-business', file: '03-ceo-mindset',
    draw: ({ T, poster }) => ({
      w: W, h: H,
      body: poster(W, H, C.char, 'rgba(201,162,75,0.14)')
        + rule(250, 380, 650, C.gold, 3)
        + T('CEO', { font: 'pf900', size: 300, x: 450, y: 680, fill: C.gold, ls: 0.04 })
        + T('MINDSET', { font: 'oswald300', size: 70, x: 450, y: 800, fill: C.bone, ls: 0.6 })
        + rule(250, 870, 650, C.gold, 3),
    }),
  },
  {
    category: '04-business', file: '04-boss-crown',
    draw: ({ T }) => {
      const crown = 'M290 360L250 120L390 240L500 80L610 240L750 120L710 360Z'
      let tips = ''
      for (const [x, y] of [[250, 120], [500, 80], [750, 120]]) tips += `<circle cx="${x}" cy="${y}" r="26" fill="${C.gold}"/>`
      return {
        w: 1000, h: 760,
        body: `<path d="${crown}" fill="${C.gold}"/>${tips}<rect x="290" y="380" width="420" height="44" rx="8" fill="${C.gold}"/>`
          + T('BOSS', { font: 'anton', size: 290, x: 500, y: 740, fill: INK, ls: 0.1 }),
      }
    },
  },
  {
    category: '04-business', file: '05-plan-execute-repeat',
    draw: ({ T }) => {
      let body = ''
      ;['PLAN.', 'EXECUTE.', 'REPEAT.'].forEach((w, i) => {
        const y = 200 + i * 220
        body += T(`0${i + 1}`, { font: 'oswald500', size: 70, x: 90, y: y - 70, anchor: 'start', fill: C.red })
        body += T(w, { font: 'oswald700', size: 200, x: 220, y, anchor: 'start', fill: INK, ls: 0.02 })
      })
      return { w: 1060, h: 700, body }
    },
  },
]
