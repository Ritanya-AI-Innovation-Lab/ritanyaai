// Local instance-based learning over patches. Features are deliberately interpretable:
// RGB means, luminance variation, and horizontal and vertical texture energy.
function patches(rgba, width, height, size) {
  const cols = Math.floor(width / size),
    rows = Math.floor(height / size),
    bank = []
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      let r = 0,
        g = 0,
        b = 0,
        sq = 0,
        dx = 0,
        dy = 0
      for (let j = 0; j < size; j++)
        for (let i = 0; i < size; i++) {
          const k = 4 * ((size * y + j) * width + size * x + i)
          r += rgba[k]
          g += rgba[k + 1]
          b += rgba[k + 2]
          sq += rgba[k + 1] ** 2
          if (i) dx += Math.abs(rgba[k + 1] - rgba[k - 3])
          if (j) dy += Math.abs(rgba[k + 1] - rgba[k + 1 - width * 4])
        }
      const n = size * size
      bank.push([r / n, g / n, b / n, Math.sqrt(Math.max(0, sq / n - (g / n) ** 2)), dx / n, dy / n])
    }
  return { cols, rows, bank }
}
function distance(a, b) {
  return (
    ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2) / 3 +
    0.8 * (a[3] - b[3]) ** 2 +
    0.5 * ((a[4] - b[4]) ** 2 + (a[5] - b[5]) ** 2)
  )
}
const median = (arr) => arr.sort((a, b) => a - b)[Math.floor(arr.length / 2)] || 0
/** @param {Uint8ClampedArray | Uint8Array} rgba
 * @param {number} width
 * @param {number} height
 * @param {Uint8ClampedArray | Uint8Array | null} [reference]
 */
export function screen(rgba, width, height, reference = null) {
  const candidates = []
  for (const size of [4, 8, 16]) {
    const { cols, rows, bank } = patches(rgba, width, height, size)
    const model = reference ? patches(reference, width, height, size).bank : bank
    const radius = reference ? 1 : 4
    const scores = []
    for (let y = radius; y < rows - radius; y++)
      for (let x = radius; x < cols - radius; x++) {
        const q = bank[y * cols + x]
        let best = Infinity,
          second = Infinity,
          third = Infinity
        for (let j = -radius; j <= radius; j++)
          for (let i = -radius; i <= radius; i++) {
            // Without a reference, leave a gap so a small flaw cannot match itself.
            if (!reference && Math.max(Math.abs(i), Math.abs(j)) < 3) continue
            const d = distance(q, model[(y + j) * cols + x + i])
            if (d < best) {
              third = second
              second = best
              best = d
            } else if (d < second) {
              third = second
              second = d
            } else if (d < third) third = d
          }
        let score = reference ? Math.sqrt(best) : Math.sqrt((best + second + third) / 3)
        if (!reference && score > 18 && (q[3] > 16 || q[1] > 95)) {
          // Repeated findings along a button placket are weaker evidence than isolated ones.
          let match = Infinity
          for (let j = 0; j < rows; j++)
            if (Math.abs(j - y) > radius * 1.6) {
              for (let i = -1; i <= 1; i++) match = Math.min(match, distance(q, bank[j * cols + x + i]))
            }
          score = Math.min(score, Math.sqrt(match) * 1.45)
        }
        scores.push({ x, y, score })
      }
    const mid = median(scores.map((p) => p.score)),
      mad = median(scores.map((p) => Math.abs(p.score - mid)))
    const threshold = Math.max(reference ? 15 : 24, mid + 5.5 * Math.max(1, mad))
    for (const p of scores)
      if (p.score > threshold || (!reference && p.score > 15)) {
        const feature = bank[p.y * cols + p.x]
        let isolated = 0
        if (!reference) {
          if (p.x < cols * 0.045 || p.x > cols * 0.955 || p.y < rows * 0.05 || p.y > rows * 0.95) continue
          const ring = []
          for (let j = -radius; j <= radius; j++)
            for (let i = -radius; i <= radius; i++) {
              if (Math.max(Math.abs(i), Math.abs(j)) === radius)
                ring.push(bank[(p.y + j) * cols + p.x + i][1])
            }
          // Promote a dark spot surrounded on all sides by lighter material.
          const contrast = median(ring) - feature[1]
          if (contrast > 25 && ring[1] - feature[1] > 12 && ring[30] - ring[1] < 32 && feature[3] < 12)
            isolated = threshold * 1.5
          if (contrast < -55 && feature[3] > 35) isolated = threshold
        }
        if (!isolated && p.score <= threshold * (reference ? 1 : 1.4)) continue
        const w = Math.max(32, 4 * size) / width,
          h = Math.max(32, 4 * size) / height
        const x = Math.max(0, Math.min(1 - w, ((p.x + 0.5) * size) / width - w / 2))
        const y = Math.max(0, Math.min(1 - h, ((p.y + 0.5) * size) / height - h / 2))
        candidates.push({
          x,
          y,
          w,
          h,
          score: (p.score + isolated) / (p.score + isolated + threshold),
          type: 'other',
        })
      }
  }
  const result = []
  for (const p of candidates.sort((a, b) => b.score - a.score)) {
    if (
      !result.some(
        (q) =>
          Math.abs(q.x + q.w / 2 - p.x - p.w / 2) < (q.w + p.w) * 0.57 &&
          Math.abs(q.y + q.h / 2 - p.y - p.h / 2) < (q.h + p.h) * 0.57,
      )
    )
      result.push(p)
    if (result.length === 6) break
  }
  return result
}
