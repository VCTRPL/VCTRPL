// Gera as artes do perfil em assets/, com a identidade do zed-dev.vercel.app.
// Uso: node tools/build.mjs
// O GitHub mostra SVG como <img> e não carrega nada externo: fontes e fotos vão embutidas.
import { writeFileSync, mkdirSync } from "node:fs"

const OUT = new URL("../assets/", import.meta.url)
mkdirSync(OUT, { recursive: true })
const SITE = "https://zed-dev.vercel.app"
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

const get = async (url) => {
  const r = await fetch(url, { headers: { "User-Agent": UA } })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r
}
const dataUri = async (url, type) => `data:${type};base64,${Buffer.from(await (await get(url)).arrayBuffer()).toString("base64")}`

const FAMILIES = {
  serif: ["Instrument Serif", "ital@0;1"],
  mono: ["DM Mono", "wght@400;500"],
  sans: ["Instrument Sans", "wght@500;600"],
}
async function fonts(svg) {
  const text = [...new Set(svg.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " "))].join("")
  let css = ""
  for (const [key, [name, axis]] of Object.entries(FAMILIES)) {
    if (!svg.includes(`class="${key}"`)) continue
    const sheet = await (await get(`https://fonts.googleapis.com/css2?family=${name.replace(/ /g, "+")}:${axis}&text=${encodeURIComponent(text)}`)).text()
    for (const [, face] of sheet.matchAll(/@font-face\s*{([^}]*)}/g)) {
      const pick = (p) => new RegExp(`${p}:\\s*([^;]+)`).exec(face)[1]
      const url = /url\(([^)]+)\)/.exec(face)[1]
      css += `@font-face{font-family:'${name}';font-style:${pick("font-style")};font-weight:${pick("font-weight")};src:url(${await dataUri(url, "font/woff2")}) format('woff2')}`
    }
  }
  return css
}
const BASE = `.serif{font-family:'Instrument Serif',Georgia,serif}.mono{font-family:'DM Mono',ui-monospace,monospace}.sans{font-family:'Instrument Sans',system-ui,sans-serif;font-weight:500}`
const STILL = `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`

async function save(name, w, h, label, body, css = "") {
  const esc = label.replace(/&/g, "&amp;").replace(/"/g, "&quot;")
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc}"><style>${await fonts(body)}${BASE}${css}${STILL}</style>${body}</svg>\n`
  writeFileSync(new URL(name, OUT), svg)
  console.log(name.padEnd(28), (svg.length / 1024).toFixed(0) + " KB")
}

// ruído determinístico, a mesma ideia do LightField do site
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
const mix = (a, b, t) => "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("")
const BLUE = [47, 107, 255], DEEP = [22, 54, 170], ORANGE = [255, 164, 99], HOT = [255, 241, 226]
const LOGO = (fill) => `<path d="M132 150 H352 L148 362 H352" fill="none" stroke="${fill}" stroke-width="58" stroke-linecap="square"/><circle cx="414" cy="333" r="33" fill="#ffa463"/>`

// ---- cortina de luz ----
function curtain(W, H, HY) {
  const stops = [0, 1, 2, 3, 4].map((k) => {
    const t = k / 4
    return `<linearGradient id="g${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(DEEP, DEEP, 0)}" stop-opacity="0"/><stop offset=".35" stop-color="${mix(DEEP, BLUE, .4)}" stop-opacity=".5"/><stop offset=".68" stop-color="${mix(BLUE, ORANGE, t * .85)}" stop-opacity=".85"/><stop offset="1" stop-color="${mix(ORANGE, HOT, t)}"/></linearGradient><linearGradient id="r${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(ORANGE, HOT, t * .7)}" stop-opacity=".6"/><stop offset=".5" stop-color="${mix(BLUE, ORANGE, t * .6)}" stop-opacity=".18"/><stop offset="1" stop-color="#1636aa" stop-opacity="0"/></linearGradient>`
  }).join("")
  const layer = (pitch, seed, gain, animate) => {
    let up = "", down = ""
    for (let i = 0, x = -pitch; x < W; i++) {
      const w = pitch * (.35 + 1.1 * hash(i + seed))
      const t = (x - W / 2) / (W / 2)
      const env = Math.exp(-(t * t) / .3)
      const h = HY * (.5 + .5 * env) * (.62 + .38 * hash(i * 1.7 + seed))
      const k = Math.min(4, Math.round(env * 4.2))
      const o = (gain * (.28 + .72 * env) * (.25 + .75 * hash(i * 3.1 + seed))).toFixed(2)
      const cls = animate ? ` class="s${Math.floor(hash(i + 5.5) * 4)}"` : ""
      up += `<rect${cls} x="${x.toFixed(1)}" y="${(HY - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="url(#g${k})" opacity="${o}"/>`
      if (!animate) down += `<rect x="${x.toFixed(1)}" y="${HY}" width="${w.toFixed(1)}" height="${H - HY}" fill="url(#r${k})" opacity="${o}"/>`
      x += w + pitch * .5 * hash(i * 2.3 + seed)
    }
    return up + down
  }
  const sparks = Array.from({ length: 30 }, (_, i) => {
    const t = (hash(i * 7.1) + hash(i * 3.3) + hash(i * 1.7)) / 3 - .5
    return `<circle class="sp" cx="${(W / 2 + t * W * .9).toFixed(0)}" cy="${(HY - 10 - hash(i * 2.9) * 40).toFixed(0)}" r="${(.8 + hash(i * 4.4) * 1.3).toFixed(1)}" fill="${hash(i * 8.8) < .55 ? "#ffa463" : "#80a6ff"}" style="animation-duration:${(6 + hash(i * 5.5) * 6).toFixed(1)}s;animation-delay:-${(hash(i * 6.6) * 10).toFixed(1)}s"/>`
  }).join("")
  return {
    defs: stops + `<radialGradient id="glow"><stop offset="0" stop-color="#fff1e2" stop-opacity=".7"/><stop offset=".25" stop-color="#ffa463" stop-opacity=".4"/><stop offset="1" stop-color="#2f6bff" stop-opacity="0"/></radialGradient><linearGradient id="hz"><stop offset="0" stop-color="#ffa463" stop-opacity=".15"/><stop offset=".5" stop-color="#fff1e2"/><stop offset="1" stop-color="#ffa463" stop-opacity=".15"/></linearGradient><linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0d12"/><stop offset=".35" stop-color="#0b0d12" stop-opacity=".62"/><stop offset=".62" stop-color="#0b0d12" stop-opacity="0"/></linearGradient><radialGradient id="orb" cx=".5" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#0b0d12" stop-opacity=".5"/></radialGradient><filter id="silk" x="-5%" width="110%"><feGaussianBlur stdDeviation="3.2 0"/></filter><filter id="hot" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
    art: `<rect width="${W}" height="${H}" fill="#0b0d12"/><g filter="url(#silk)">${layer(15, 1.3, 1.25, false)}</g><g>${layer(9, 40.7, .75, true)}</g><ellipse cx="${W / 2}" cy="${HY}" rx="${W * .4}" ry="${H * .3}" fill="url(#glow)"/><rect y="${HY - 1}" width="${W}" height="2" fill="url(#hz)"/>${sparks}<rect width="${W}" height="${H}" fill="url(#top)"/>`,
  }
}
const CURTAIN_CSS = `.s0,.s1,.s2,.s3{animation:sh 4s ease-in-out infinite alternate}.s1{animation-duration:5.2s;animation-delay:-1s}.s2{animation-duration:3.4s;animation-delay:-2s}.s3{animation-duration:6.1s;animation-delay:-3s}@keyframes sh{from{fill-opacity:.35}to{fill-opacity:1}}.sp{opacity:0;animation:rise 8s linear infinite}@keyframes rise{0%{transform:translateY(0);opacity:0}15%{opacity:.9}100%{transform:translateY(-260px);opacity:0}}`
const orb = (x, y, r) => `<g transform="translate(${x} ${y})"><circle r="${r * 1.4}" fill="none" stroke="#fff" stroke-opacity=".2"/><circle r="${r}" fill="#0b0d12" fill-opacity=".3"/><circle r="${r}" fill="url(#orb)" stroke="#fff" stroke-opacity=".4"/><g transform="scale(${r / 410}) translate(-273 -252)">${LOGO("#fff")}</g></g>`
const pill = (x, y, w, h, tag, tagW, text, size) => `<g transform="translate(${x - w / 2} ${y - h / 2})"><rect width="${w}" height="${h}" rx="${h / 2}" fill="#0b0d12" fill-opacity=".55"/><rect width="${w}" height="${h}" rx="${h / 2}" fill="#fff" fill-opacity=".08" stroke="#fff" stroke-opacity=".2"/><rect x="6" y="6" width="${tagW}" height="${h - 12}" rx="${(h - 12) / 2}" fill="#ffa463"/><text class="mono" x="${6 + tagW / 2}" y="${h / 2 + size * .34}" text-anchor="middle" font-size="${size}" font-weight="500" fill="#0b0d12">${tag}</text><text class="sans" x="${6 + tagW + (w - tagW - 6) / 2}" y="${h / 2 + size * .36}" text-anchor="middle" font-size="${size * 1.12}" fill="#eef1f6">${text}</text></g>`

const ALT = "Victor Paula, zed.dev. Sites e sistemas, do Figma ao deploy. Busco estágio em desenvolvimento. Abrir zed-dev.vercel.app"
{
  const W = 1280, H = 560, c = curtain(W, H, 480)
  await save("banner.svg", W, H, ALT, `<defs>${c.defs}<clipPath id="f"><rect width="${W}" height="${H}" rx="28"/></clipPath></defs><g clip-path="url(#f)">${c.art}
<g transform="translate(48 34) scale(.085)"><g transform="translate(-100 -100)">${LOGO("#fff")}</g></g><text class="sans" x="92" y="54" font-size="25" fill="#eef1f6">zed<tspan fill-opacity=".6">.dev</tspan></text>
<text class="mono" x="${W - 48}" y="53" text-anchor="end" font-size="22" fill="#eef1f6">zed-dev.vercel.app ↗</text>
${pill(640, 106, 520, 52, "ESTÁGIO", 122, "Aberto a vagas em desenvolvimento", 19)}
<text class="serif" x="640" y="232" text-anchor="middle" font-size="96" fill="#fff" letter-spacing="-1.6">Sites e sistemas, do Figma ao <tspan font-style="italic" fill="#ffa463" filter="url(#hot)">deploy</tspan>.</text>
<text class="mono" x="640" y="290" text-anchor="middle" font-size="25" fill="#eef1f6">Victor Paula · Engenharia de Software, PUC Minas</text>
${orb(640, 410, 50)}</g><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#fff" stroke-opacity=".1"/>`, CURTAIN_CSS)
}

// ---- títulos de seção: faixa escura com a linha de luz do site, legível nos dois temas ----
const TITLES = {
  sobre: ["Sobre", "Quem é o ", "Victor", "?"],
  projetos: ["Projetos", "Feitos, publicados e ", "no ar", "."],
  stack: ["Tecnologias", "O que eu ", "uso", "."],
  contato: ["Contato", "Vamos ", "conversar", "?"],
}
for (const [id, [eyebrow, a, em, z]] of Object.entries(TITLES)) {
  const W = 860, H = 136
  await save(`titulo-${id}.svg`, W, H, `${eyebrow}: ${a}${em}${z}`, `<defs><clipPath id="f"><rect width="${W}" height="${H}" rx="22"/></clipPath><radialGradient id="g" cx=".12" cy=".5" r=".6"><stop offset="0" stop-color="#2f6bff" stop-opacity=".3"/><stop offset="1" stop-color="#2f6bff" stop-opacity="0"/></radialGradient><radialGradient id="o"><stop offset="0" stop-color="#ffa463" stop-opacity=".55"/><stop offset="1" stop-color="#ffa463" stop-opacity="0"/></radialGradient><linearGradient id="l"><stop offset=".1" stop-color="#2f6bff" stop-opacity="0"/><stop offset=".45" stop-color="#2f6bff"/><stop offset=".7" stop-color="#fff1e2"/><stop offset=".95" stop-color="#ffa463" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#f)"><rect width="${W}" height="${H}" fill="#0b0d12"/><rect width="${W}" height="${H}" fill="url(#g)"/><ellipse cx="600" cy="${H}" rx="230" ry="34" fill="url(#o)"/><rect y="${H - 2}" width="${W}" height="2" fill="url(#l)"/></g><circle cx="35" cy="38" r="5" fill="#ffa463"/><text class="mono" x="50" y="44" font-size="17" letter-spacing="2" fill="#c9cfdb">${eyebrow.toUpperCase()}</text><text class="serif" x="29" y="106" font-size="60" letter-spacing="-.9" fill="#fff">${a}<tspan font-style="italic" fill="#ffa463">${em}</tspan>${z}</text><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="21.5" fill="none" stroke="#fff" stroke-opacity=".12"/>`)
}

// ---- botões ----
const BUTTONS = [["site", "Abrir meu site →", 216, true], ["curriculo", "Ver currículo", 168], ["linkedin", "LinkedIn", 128], ["email", "E-mail", 112]]
for (const [id, text, w, primary] of BUTTONS)
  await save(`botao-${id}.svg`, w, 52, text.replace(" →", ""), `<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${primary ? "#4a80ff" : "#262b38"}"/><stop offset="1" stop-color="${primary ? "#1f56e0" : "#141821"}"/></linearGradient></defs><rect x="1" y="1" width="${w - 2}" height="50" rx="25" fill="url(#b)" stroke="${primary ? "#8fb0ff" : "#3a4152"}"/><text class="sans" x="${w / 2}" y="32" text-anchor="middle" font-size="18" fill="#fff">${text}</text>`)

// ---- projetos ----
const PF = "https://portfolio-zed-sigma.vercel.app/work"
const PROJECTS = [
  ["xcar", "XCAR Veículos", "Next.js · Three.js", "Cliente · no ar", ["Loja de carros em Betim: logo em 3D,", "estoque com filtro e contato no WhatsApp."], "#c0142e", `${SITE}/work/xcar.webp`, "image/webp"],
  ["zed", "zed.dev", "React · WebGL", "Meu site · no ar", ["Meu estúdio: cortina de luz em WebGL,", "pastas de vidro e rodapé interativo."], "#2f6bff", `${SITE}/work/zed-home.webp`, "image/webp"],
  ["portfolio3d", "Portfólio 3D", "Three.js · React", "Projeto pessoal", ["Um escritório retrô: ligue o computador", "e o currículo abre na tela CRT."], "#ff7a3d", `${SITE}/work/portfolio3d.webp`, "image/webp"],
  ["fatboy", "FatBoy Smoke House", "Vite · GSAP", "Conceito", ["Hamburgueria American BBQ: cardápio,", "horário de cada casa e reserva."], "#ff3b1f", `${PF}/fatboy-hero.jpg`, "image/jpeg"],
]
for (const [id, name, tag, status, lines, glow, img, type] of PROJECTS) {
  const W = 640, H = 600
  const pw = status.length * 17 * .65 + 32
  await save(`projeto-${id}.svg`, W, H, `${name} (${status}). ${lines.join(" ")} ${tag}`, `<defs><clipPath id="f"><rect width="${W}" height="${H}" rx="32"/></clipPath><clipPath id="s"><rect x="28" y="28" width="584" height="336" rx="18"/></clipPath><radialGradient id="g" cx=".8" cy="0" r=".95"><stop offset="0" stop-color="${glow}" stop-opacity=".6"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient><pattern id="d" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#fff" fill-opacity=".09"/></pattern></defs><g clip-path="url(#f)"><rect width="${W}" height="${H}" fill="#0d1018"/><rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#d)"/></g>
<image href="${await dataUri(img, type)}" x="28" y="28" width="584" height="336" preserveAspectRatio="xMidYMin slice" clip-path="url(#s)"/><rect x="28.5" y="28.5" width="583" height="335" rx="17.5" fill="none" stroke="#fff" stroke-opacity=".18"/>
<text class="serif" x="32" y="432" font-size="50" letter-spacing="-.6" fill="#fff">${name}</text><g transform="translate(580 416)"><circle r="26" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".25"/><path d="M-7 7 L7 -7 M-4 -7 H7 V4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>
${lines.map((l, i) => `<text class="sans" x="32" y="${474 + i * 30}" font-size="23" fill="#c9cfdb">${l}</text>`).join("")}
<rect x="32" y="534" width="${pw}" height="36" rx="18" fill="${id === "xcar" || id === "zed" ? "#ffa463" : "#fff"}" fill-opacity="${id === "xcar" || id === "zed" ? 1 : .12}"/><text class="mono" x="${32 + pw / 2}" y="558" text-anchor="middle" font-size="17" fill="${id === "xcar" || id === "zed" ? "#0b0d12" : "#eef1f6"}">${status}</text><text class="mono" x="608" y="558" text-anchor="end" font-size="17" fill="#aab2c2">${tag}</text>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="31.5" fill="none" stroke="#fff" stroke-opacity=".14"/>`)
}

// ---- tecnologias ----
const STACK = [["React", "react"], ["Next.js", "nextjs"], ["TypeScript", "typescript"], ["JavaScript", "javascript"], ["Three.js", "threejs", 1], ["Tailwind", "tailwindcss"], ["Node.js", "nodejs"], ["Java", "java"], ["Python", "python"], ["Figma", "figma"], ["GitHub", "github", 1], ["Vercel", "vercel", 1]]
const icons = await Promise.all(STACK.map(([, f]) => dataUri(`${SITE}/icons/${f}.svg`, "image/svg+xml")))
for (const [name, cols, W, cell, fs] of [["stack.svg", 6, 860, 136, 19]]) {
  const rows = STACK.length / cols, H = rows * cell + 40, cw = (W - 40) / cols
  await save(name, W, H, "Tecnologias: " + STACK.map((s) => s[0]).join(", "), `<defs><radialGradient id="g" cx=".5" cy="1.1" r=".8"><stop offset="0" stop-color="#ffa463" stop-opacity=".28"/><stop offset=".45" stop-color="#2f6bff" stop-opacity=".2"/><stop offset="1" stop-color="#2f6bff" stop-opacity="0"/></radialGradient><pattern id="d" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#fff" fill-opacity=".08"/></pattern><filter id="inv"><feColorMatrix values="-1 0 0 0 1 0 -1 0 0 1 0 0 -1 0 1 0 0 0 1 0"/></filter></defs>
<rect width="${W}" height="${H}" rx="28" fill="#0d1018"/><rect width="${W}" height="${H}" rx="28" fill="url(#g)"/><rect width="${W}" height="${H}" rx="28" fill="url(#d)"/><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#fff" stroke-opacity=".14"/>` + STACK.map(([label, , inv], i) => {
    const x = 20 + (i % cols + .5) * cw, y = 20 + Math.floor(i / cols) * cell
    return `<image href="${icons[i]}" x="${x - 26}" y="${y + 28}" width="52" height="52"${inv ? ' filter="url(#inv)"' : ""}/><text class="sans" x="${x}" y="${y + 116}" text-anchor="middle" font-size="${fs}" fill="#eef1f6">${label}</text>`
  }).join(""))
}

// ---- rodapé: pontos em meio-tom, como no site ----
{
  const W = 1280, H = 260, step = 13
  let dots = ""
  for (let y = 8; y < H; y += step) for (let x = 8; x < W; x += step) {
    const t = (x - W / 2) / (W / 2), v = y / H
    const e = Math.exp(-(t * t) / .35) * Math.pow(v, 1.4) + .12 * Math.pow(v, 2)
    const r = 5.4 * e * (.75 + .25 * Math.sin(x * .021) * Math.cos(y * .05))
    if (r > .5) dots += `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="${mix(BLUE, ORANGE, Math.min(1, Math.max(0, e * 1.35 - .15)))}"/>`
  }
  await save("rodape.svg", W, H, "Conheça o site: zed-dev.vercel.app", `<defs><clipPath id="f"><rect width="${W}" height="${H}" rx="28"/></clipPath><radialGradient id="k"><stop offset="0" stop-color="#0b0d12" stop-opacity=".9"/><stop offset=".6" stop-color="#0b0d12" stop-opacity=".6"/><stop offset="1" stop-color="#0b0d12" stop-opacity="0"/></radialGradient></defs><g clip-path="url(#f)"><rect width="${W}" height="${H}" fill="#0b0d12"/>${dots}<ellipse cx="640" cy="118" rx="470" ry="120" fill="url(#k)"/></g><text class="serif" x="640" y="122" text-anchor="middle" font-size="76" letter-spacing="-1" fill="#fff">O resto está no <tspan font-style="italic" fill="#ffa463">site</tspan>.</text><text class="mono" x="640" y="172" text-anchor="middle" font-size="26" fill="#eef1f6">zed-dev.vercel.app ↗</text><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#fff" stroke-opacity=".1"/>`)
}
