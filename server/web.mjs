import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
export function headers(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; object-src 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'",
  )
}
export function serveAsset(p, res) {
  const file = join(root, p === '/' ? 'index.html' : p)
  if (
    !/^\/[A-Za-z0-9_./-]*$/.test(p) ||
    p.includes('..') ||
    !types[extname(file)] ||
    !existsSync(file) ||
    !statSync(file).isFile()
  ) {
    res.writeHead(404)
    return res.end()
  }
  res.writeHead(200, { 'Content-Type': types[extname(file)] })
  createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
}
