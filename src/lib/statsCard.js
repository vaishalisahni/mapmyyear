import { statRows } from './stats.js'
import { loadFonts } from './draw.js'

/** A 1080×1920 story image with the headline numbers. Contains no map or locations. */
export async function statsCard(stats, label) {
  await loadFonts()
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const ctx = canvas.getContext('2d')
  const bg = ctx.createLinearGradient(0, 0, 0, 1920)
  bg.addColorStop(0, '#1d3b2a')
  bg.addColorStop(1, '#0b120e')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1080, 1920)
  ctx.textAlign = 'center'
  const text = (str, y, font, color = '#e8ede9') => {
    ctx.font = font
    ctx.fillStyle = color
    ctx.fillText(str, 540, y)
  }
  text('MY TRAVEL WRAPPED', 200, '700 40px "DM Sans"', '#ffd65a')
  text(label, 300, '600 76px "Cormorant Garamond"')
  statRows(stats).forEach(([value, name], i) => {
    text(value, 500 + i * 215, '700 104px "DM Sans"')
    text(name, 558 + i * 215, '500 34px "DM Sans"', '#9db0a3')
  })
  text('mapmyyear-black.vercel.app', 1840, '500 32px "DM Sans"', '#9db0a3')
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}
