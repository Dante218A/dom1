// Makes "before renovation" versions of finished interiors with Gemini image editing (Nano Banana).
// Reads GEMINI_API_KEY from .env.local in the project root (git-ignored). Never prints the key.
// Run: node scripts/nano-before.mjs   (or add a name to redo one photo: node scripts/nano-before.mjs cafe)
// Needs billing enabled on the Google AI Studio key: the free tier allows 0 image requests.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MODEL = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image'

const envText = fs.existsSync(`${ROOT}/.env.local`) ? fs.readFileSync(`${ROOT}/.env.local`, 'utf8') : ''
const key = envText.match(/^GEMINI_API_KEY\s*=\s*"?([^"\r\n]+)"?/m)?.[1]?.trim()
if (!key) {
  console.error('GEMINI_API_KEY не найден в D:/dom1/.env.local')
  process.exit(1)
}

const common =
  'Keep exactly the same camera angle, framing, walls, ceiling, windows and doors in the same places. ' +
  'Remove all furniture, decor, textiles, lamps and plants. Photorealistic photo, same lighting direction.'

const jobs = [
  { src: 'public/project-cafe.png', out: 'public/images/before/cafe.jpg', prompt: 'Show this same cafe space BEFORE renovation: empty, grey uneven walls with old plaster, bare concrete floor, construction dust, loose wires hanging from the ceiling. ' + common },
  { src: 'public/project-house.png', out: 'public/images/before/house.jpg', prompt: 'Show this same room of a private house BEFORE renovation: empty, walls with rough grey plaster, screed floor, a few bags of building mix in the corner. ' + common },
  { src: 'public/studio-hero.png', out: 'public/images/before/living.jpg', prompt: 'Show this same space BEFORE renovation: empty, old worn walls, bare concrete floor, bare light bulbs hanging on wires. ' + common },
]

const only = process.argv[2]
fs.mkdirSync(`${ROOT}/public/images/before`, { recursive: true })

for (const job of jobs) {
  if (only && !job.out.includes(only)) continue
  const image = fs.readFileSync(path.join(ROOT, job.src)).toString('base64')
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: job.prompt }, { inline_data: { mime_type: 'image/png', data: image } }] }],
      generationConfig: { responseModalities: ['IMAGE'] },
    }),
  })
  const data = await res.json()
  if (!res.ok) {
    console.error(job.out, '→ ошибка', res.status, data?.error?.message)
    continue
  }
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data)
  const blob = part?.inlineData || part?.inline_data
  if (!blob) {
    console.error(job.out, '→ картинки нет в ответе', JSON.stringify(data).slice(0, 300))
    continue
  }
  const ext = blob.mimeType?.includes('png') || blob.mime_type?.includes('png') ? '.png' : '.jpg'
  const out = job.out.replace(/\.jpg$/, ext)
  fs.writeFileSync(path.join(ROOT, out), Buffer.from(blob.data, 'base64'))
  console.log('готово:', out)
}
