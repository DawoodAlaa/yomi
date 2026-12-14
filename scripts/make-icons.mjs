// بيعمل أيقونات التطبيق PNG من favicon.svg — شغّله بـ: node scripts/make-icons.mjs
import sharp from 'sharp'
import { readFileSync } from 'node:fs'

const svg = readFileSync('public/favicon.svg')
// نسخة مربعة من غير حواف مدورة (iOS و Android بيدوروها بنفسهم)
const square = Buffer.from(svg.toString().replace('rx="112"', 'rx="0"'))
// maskable: الرسمة أصغر عشان تفضل جوه المنطقة الآمنة
const maskable = Buffer.from(
  square.toString().replace('<g transform="rotate(-90 256 256)">', '<g transform="translate(51 51) scale(0.8) rotate(-90 256 256)">'),
)

await sharp(svg).resize(192, 192).png().toFile('public/pwa-192.png')
await sharp(svg).resize(512, 512).png().toFile('public/pwa-512.png')
await sharp(maskable).resize(512, 512).png().toFile('public/pwa-maskable-512.png')
await sharp(square).resize(180, 180).png().toFile('public/apple-touch-icon.png')
console.log('icons done')
