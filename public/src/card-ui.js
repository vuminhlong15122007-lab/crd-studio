(() => {
 'use strict'
 const svgNS = 'http://www.w3.org/2000/svg'
 const canvas = document.getElementById('canvas')
 const colors = [
  ['#dcefe9', '#116e63'], ['#e5ecfa', '#48618e'],
  ['#f8ecdc', '#865b32'], ['#eee7f5', '#735b8a']
 ]
 function decorate() {
  const root = canvas.querySelector('svg')
  if (!root) return
  for (const card of root.querySelectorAll('[data-node-id][data-kind="character"]')) {
   if (card.dataset.uiCard || card.querySelector('image,[data-guise]')) continue
   const rows = card.querySelectorAll('[data-node-text]')
   if (rows.length !== 1 || rows[0].dataset.nodeText !== 'name') continue
   const rect = card.querySelector(':scope > rect')
   const name = rows[0]
   if (!rect) continue
   const x = Number(rect.getAttribute('x')), y = Number(rect.getAttribute('y'))
   const w = Number(rect.getAttribute('width')), h = Number(rect.getAttribute('height'))
   const label = name.textContent.trim()
   // Keep long names in the original layout rather than clipping them.
   if (!label || w < 120 || h < 40 || label.length * 9 > w - 57) continue
   const hash = Array.from(card.dataset.nodeId).reduce((a, c) => ((a * 31 + c.codePointAt(0)) >>> 0), 0)
   const [background, ink] = colors[hash % colors.length]
   const cx = x + 23, cy = y + h / 2
   const circle = document.createElementNS(svgNS, 'circle')
   circle.setAttribute('cx', cx); circle.setAttribute('cy', cy); circle.setAttribute('r', '15')
   circle.setAttribute('fill', background); circle.setAttribute('aria-hidden', 'true')
   circle.setAttribute('class', 'ui-card-avatar')
   const initials = document.createElementNS(svgNS, 'text')
   initials.setAttribute('x', cx); initials.setAttribute('y', cy)
   initials.setAttribute('text-anchor', 'middle'); initials.setAttribute('dominant-baseline', 'central')
   initials.setAttribute('fill', ink); initials.setAttribute('font-size', '10')
   initials.setAttribute('font-weight', '700'); initials.setAttribute('aria-hidden', 'true')
   initials.setAttribute('class', 'ui-card-initials')
   initials.textContent = label.split(/\s+/).slice(-2).map(part => Array.from(part)[0] || '').join('').toLocaleUpperCase('vi')
   card.insertBefore(circle, name); card.insertBefore(initials, name)
   name.setAttribute('x', x + 46); name.setAttribute('text-anchor', 'start')
   const death = card.querySelector(':scope > [data-mark="death"][data-death-target="box"]')
   if (death) {
    const lines = death.querySelectorAll('line')
    if (lines.length === 2) {
     const points = [[cx - 10, cy - 10, cx + 10, cy + 10], [cx - 10, cy + 10, cx + 10, cy - 10]]
     lines.forEach((line, i) => ['x1', 'y1', 'x2', 'y2'].forEach((key, j) => line.setAttribute(key, points[i][j])))
     death.setAttribute('stroke-width', '2.2')
     // Place the cross above the avatar and initials.
     card.insertBefore(death, name)
    }
   }
   card.dataset.uiCard = 'true'
  }
 }
 window.addEventListener('crd:built', decorate)
 decorate()
})()
