<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'
import { data as graphData } from '../data/courses.data.mjs'

const NODE_W = 160
const NODE_H = 48
const COL_GAP = 22
const SUBROW_GAP = 30
const LAYER_GAP = 30
const FRAME_PAD_X = 18
const FRAME_PAD_TOP = 34
const FRAME_PAD_BOTTOM = 16
const CANVAS_PAD = 20

const program = ref('cs') // 'cs' | 'it' | 'all'
const showElectives = ref(false)
const selectedCode = ref(null)
const hoveredCode = ref(null)
const inspectorOpen = ref(false)
const zoom = ref(1)
const viewportRef = ref(null)

// Curated trunk column hints per program (keeps trunks straight and crossings minimal).
// Any course added later via PR falls back cleanly to an automatic slot.
const COLUMN_HINTS = {
  cs: {
    // Year 1
    'MATH 1111': 0,
    'SITE 1101': 6,
    // Year 2
    'MATH 1222': 0,
    'PHYS 1201': 1,
    'MATH 3501': 2,
    'CSCI 1101': 3,
    'MATH 1101': 4,
    'ENCE 2301': 5,
    'CSCI 2303': 6,
    'CSCI 1202': 3,
    // Year 3
    'MATH 2406': 1,
    'CSCI 2304': 3,
    'CSCI 2406': 5,
    'CSCI 3613': 1,
    'CSCI 3615': 3,
    'CSCI 3510': 5,
    // Year 4
    'CSCI 3509': 0,
    'CSCI 2408': 2,
    'CSCI 2407': 4,
    'SITE 4790': 5,
    'SITE 4890': 6,
    'CSCI 3612': 0,
    // Electives (optional layer 5)
    'CSCI 4700': 1,
    'CSCI 4734': 2,
    'CSCI 4701': 2,
    'CSCI 4836': 3,
    'INFT 3507': 5,
    'INFT 4733': 4,
    'CSCI 3511': 0,
    'CSCI 4731': 0,
    'CSCI 4702': 6,
    'CSCI 4703': 6,
    'ENCE 4700': 5,
    'MATH 4700': 1,
    'MATH 4800': 1,
  },
  it: {
    // Year 1
    'MATH 1111': 0,
    'SITE 1101': 5,
    // Year 2
    'MATH 1222': 0,
    'PHYS 1201': 1,
    'MATH 2406': 2,
    'CSCI 1101': 3,
    'MATH 1101': 4,
    'MATH 3501': 5,
    'INFT 2404': 6,
    'CSCI 1202': 3,
    // Year 3
    'INFT 2302': 2,
    'CSCI 2304': 3,
    'CSCI 2303': 4,
    'INFT 2303': 5,
    'CSCI 3615': 3,
    'INFT 2405': 5,
    // Year 4
    'INFT 3611': 0,
    'SITE 4790': 1,
    'SITE 4890': 2,
    'INFT 3508': 4,
    'INFT 3609': 5,
    'INFT 3610': 6,
    // Electives (optional layer 5)
    'CSCI 3509': 0,
    'CSCI 3612': 0,
    'CSCI 4731': 0,
    'INFT 3506': 2,
    'CSCI 3613': 3,
    'INFT 4834': 3,
    'INFT 4732': 4,
    'INFT 4733': 4,
    'INFT 3507': 6,
    'INFT 4836': 1,
    'ENCE 4700': 6,
  },
  all: {
    // Year 1
    'MATH 1111': 0,
    'SITE 1101': 6,
    // Year 2 (8–9 courses)
    'MATH 1222': 0,
    'PHYS 1201': 1,
    'MATH 2406': 2,
    'MATH 3501': 3,
    'CSCI 1101': 4,
    'MATH 1101': 5,
    'ENCE 2301': 6,
    'CSCI 2303': 7,
    'INFT 2404': 8,
    'CSCI 1202': 4,
    // Year 3
    'INFT 2302': 3,
    'CSCI 2304': 4,
    'CSCI 2406': 6,
    'INFT 2303': 7,
    'CSCI 3613': 2,
    'CSCI 3615': 4,
    'CSCI 3510': 6,
    'INFT 2405': 7,
    // Year 4
    'CSCI 3509': 0,
    'INFT 3611': 1,
    'CSCI 2408': 3,
    'CSCI 2407': 5,
    'INFT 3508': 6,
    'INFT 3609': 7,
    'INFT 3610': 8,
    'CSCI 3612': 0,
    'SITE 4790': 3,
    'SITE 4890': 5,
  },
}

const LAYER_LABELS = {
  1: { label: 'Year 1', meta: 'Foundation' },
  2: { label: 'Year 2', meta: 'Core fundamentals' },
  3: { label: 'Year 3', meta: 'Intermediate & systems' },
  4: { label: 'Year 4', meta: 'Advanced & capstone' },
  5: { label: 'Major Electives', meta: 'Optional' },
}

const coursesByCode = computed(() => {
  const m = new Map()
  for (const c of graphData.courses) m.set(c.code, c)
  return m
})

function courseLayer(c, prog) {
  if (prog === 'cs') return c.csYear
  if (prog === 'it') return c.itYear
  if (c.csYear != null && c.itYear != null) {
    // Prefer core year over elective if it's core in either program
    const a = c.csYear <= 4 ? c.csYear : 99
    const b = c.itYear <= 4 ? c.itYear : 99
    const best = Math.min(a, b)
    return best === 99 ? 5 : best
  }
  return c.csYear ?? c.itYear ?? null
}

const visibleCourses = computed(() => {
  const maxLayer = showElectives.value ? 5 : 4
  const out = []
  for (const c of graphData.courses) {
    const layer = courseLayer(c, program.value)
    if (layer != null && layer <= maxLayer) {
      out.push({ ...c, layer })
    }
  }
  return out
})

const visibleCodeSet = computed(() => new Set(visibleCourses.value.map((c) => c.code)))

const visibleEdges = computed(() => {
  const set = visibleCodeSet.value
  return graphData.edges.filter((e) => set.has(e.source) && set.has(e.target))
})

// Compute rounded orthogonal SVG path from a list of { x, y } points
function roundedPath(points, radius = 6) {
  if (points.length < 2) return ''
  // Remove redundant collinear/duplicate points
  const pts = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const prev = pts[pts.length - 1]
    const cur = points[i]
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) < 0.5) continue
    pts.push(cur)
  }
  const clean = [pts[0]]
  for (let i = 1; i < pts.length - 1; i++) {
    const a = clean[clean.length - 1]
    const b = pts[i]
    const c = pts[i + 1]
    const sameX = Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5
    const sameY = Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5
    if (sameX || sameY) continue
    clean.push(b)
  }
  clean.push(pts[pts.length - 1])
  if (clean.length < 2) return ''

  let d = `M ${clean[0].x} ${clean[0].y}`
  for (let i = 1; i < clean.length - 1; i++) {
    const p0 = clean[i - 1]
    const p1 = clean[i]
    const p2 = clean[i + 1]
    const v1x = p1.x - p0.x
    const v1y = p1.y - p0.y
    const v2x = p2.x - p1.x
    const v2y = p2.y - p1.y
    const len1 = Math.hypot(v1x, v1y)
    const len2 = Math.hypot(v2x, v2y)
    const r = Math.min(radius, len1 / 2, len2 / 2)
    const sx = p1.x - (v1x / len1) * r
    const sy = p1.y - (v1y / len1) * r
    const ex = p1.x + (v2x / len2) * r
    const ey = p1.y + (v2y / len2) * r
    d += ` L ${sx} ${sy} Q ${p1.x} ${p1.y} ${ex} ${ey}`
  }
  const last = clean[clean.length - 1]
  d += ` L ${last.x} ${last.y}`
  return d
}

// Compute complete 4-layer (or 5-layer with electives) forest layout + collision-free edge paths
const layout = computed(() => {
  const courses = visibleCourses.value
  const edges = visibleEdges.value
  const maxLayer = showElectives.value ? 5 : 4
  const hints = COLUMN_HINTS[program.value] ?? {}
  const layerIds = [1, 2, 3, 4]
  if (maxLayer === 5 && courses.some((c) => c.layer === 5)) layerIds.push(5)

  // Group courses by layer
  const byLayer = new Map()
  for (const id of layerIds) byLayer.set(id, [])
  for (const c of courses) {
    if (byLayer.has(c.layer)) byLayer.get(c.layer).push(c)
  }

  // Build core column width from layers 1-4 so toggling electives never stretches the tree horizontally
  const layerSubrows = new Map()
  let coreMaxCols = 0

  const placeLayer = (id, capCols = null) => {
    const items = byLayer.get(id)
    const inLayerSet = new Set(items.map((c) => c.code))
    const depth = new Map()
    for (const c of items) depth.set(c.code, 0)

    // Relax longest-path depths inside the layer (safe against accidental cycles)
    for (let iter = 0; iter < items.length + 1; iter++) {
      let changed = false
      for (const e of edges) {
        if (inLayerSet.has(e.source) && inLayerSet.has(e.target)) {
          const next = (depth.get(e.source) ?? 0) + 1
          if (next > (depth.get(e.target) ?? 0)) {
            depth.set(e.target, next)
            changed = true
          }
        }
      }
      if (!changed) break
    }

    const rowMap = new Map()
    for (const c of items) {
      const d = depth.get(c.code) ?? 0
      if (!rowMap.has(d)) rowMap.set(d, [])
      rowMap.get(d).push(c)
    }

    const rows = []
    const depths = Array.from(rowMap.keys()).sort((a, b) => a - b)
    for (const d of depths) {
      const rowItems = rowMap.get(d)
      rowItems.sort((a, b) => {
        const ha = hints[a.code] ?? 99
        const hb = hints[b.code] ?? 99
        if (ha !== hb) return ha - hb
        return a.code.localeCompare(b.code)
      })

      if (capCols != null && rowItems.length > capCols) {
        // Wrap electives cleanly into rows matching the core column width.
        // Place items with incoming edges from Years 1-4 near their hinted columns in the first row.
        const hasCoreIncoming = new Set(
          edges.filter((e) => !inLayerSet.has(e.source) && inLayerSet.has(e.target)).map((e) => e.target),
        )
        const priority = rowItems.filter((c) => hasCoreIncoming.has(c.code))
        const rest = rowItems.filter((c) => !hasCoreIncoming.has(c.code))

        // First wrapped row: align priority electives under their trunk hints
        const firstPlaced = []
        const usedFirst = new Set()
        for (const c of priority) {
          let col = Math.min(capCols - 1, Math.max(0, hints[c.code] ?? 0))
          if (usedFirst.has(col)) {
            let offset = 1
            while (usedFirst.has(col + offset) && (col - offset < 0 || usedFirst.has(col - offset))) offset++
            if (col + offset < capCols && !usedFirst.has(col + offset)) col = col + offset
            else if (col - offset >= 0 && !usedFirst.has(col - offset)) col = col - offset
          }
          if (col < capCols && !usedFirst.has(col)) {
            usedFirst.add(col)
            firstPlaced.push({ course: c, col })
          } else {
            rest.unshift(c)
          }
        }
        // Fill remaining open slots in row 0 with rest items
        const remaining = []
        for (const c of rest) {
          let slot = -1
          for (let col = 0; col < capCols; col++) {
            if (!usedFirst.has(col)) {
              slot = col
              break
            }
          }
          if (slot !== -1) {
            usedFirst.add(slot)
            firstPlaced.push({ course: c, col: slot })
          } else {
            remaining.push(c)
          }
        }
        firstPlaced.sort((a, b) => a.col - b.col)
        rows.push(firstPlaced)

        // Subsequent wrapped rows left-to-right
        for (let i = 0; i < remaining.length; i += capCols) {
          const chunk = remaining.slice(i, i + capCols)
          rows.push(chunk.map((course, col) => ({ course, col })))
        }
        continue
      }

      // Place each item at its hinted column (wrapping only if slot is occupied)
      const placed = []
      const used = new Set()
      for (const c of rowItems) {
        let col = hints[c.code]
        if (col == null) {
          col = 0
          while (used.has(col)) col++
        } else if (used.has(col)) {
          let offset = 1
          while (used.has(col + offset) && (col - offset < 0 || used.has(col - offset))) offset++
          if (col - offset >= 0 && !used.has(col - offset)) col = col - offset
          else col = col + offset
        }
        if (capCols != null && col >= capCols) {
          col = 0
          while (used.has(col) && col < capCols) col++
        }
        used.add(col)
        if (capCols == null && col + 1 > coreMaxCols) coreMaxCols = col + 1
        placed.push({ course: c, col })
      }
      placed.sort((a, b) => a.col - b.col)
      rows.push(placed)
    }
    layerSubrows.set(id, rows)
  }

  for (const id of layerIds) {
    if (id <= 4) placeLayer(id, null)
  }
  const gridCols = Math.max(coreMaxCols, 4)
  if (layerIds.includes(5)) {
    placeLayer(5, gridCols)
  }
  const contentW = gridCols * NODE_W + (gridCols - 1) * COL_GAP
  const frameW = contentW + FRAME_PAD_X * 2
  const totalW = frameW + CANVAS_PAD * 2

  // Compute Y coordinates for every layer frame & node
  const frames = []
  const nodes = []
  const nodeMap = new Map()
  let yCursor = CANVAS_PAD
  let globalRow = 0
  const rowBounds = []

  for (const id of layerIds) {
    const rows = layerSubrows.get(id)
    if (rows.length === 0) continue

    const frameY = yCursor
    let innerY = frameY + FRAME_PAD_TOP

    rows.forEach((placedRow, rowIdx) => {
      const rIdx = globalRow++
      rowBounds.push({ top: innerY, bottom: innerY + NODE_H })

      // For Layer 5 (electives) when showing electives, allow wrapping cleanly at gridCols
      for (const { course, col } of placedRow) {
        const x = CANVAS_PAD + FRAME_PAD_X + col * (NODE_W + COL_GAP)
        const y = innerY
        const node = {
          ...course,
          x,
          y,
          w: NODE_W,
          h: NODE_H,
          cx: x + NODE_W / 2,
          col,
          rowIdx: rIdx,
        }
        nodes.push(node)
        nodeMap.set(course.code, node)
      }

      innerY += NODE_H
      if (rowIdx < rows.length - 1) innerY += SUBROW_GAP
    })

    const frameH = innerY - frameY + FRAME_PAD_BOTTOM
    const info = LAYER_LABELS[id] ?? { label: `Year ${id}`, meta: '' }
    const count = byLayer.get(id).length
    frames.push({
      id,
      label: info.label,
      meta: `${count} course${count === 1 ? '' : 's'}`,
      x: CANVAS_PAD,
      y: frameY,
      w: frameW,
      h: frameH,
    })

    yCursor = frameY + frameH + LAYER_GAP
  }

  const totalH = yCursor - LAYER_GAP + CANVAS_PAD

  // Precompute column gutter X coordinates (midway between adjacent columns + outer margins)
  const gutterX = (g) => {
    if (g < 0) return CANVAS_PAD + FRAME_PAD_X / 2
    if (g >= gridCols - 1) return CANVAS_PAD + FRAME_PAD_X + contentW + FRAME_PAD_X / 2
    return CANVAS_PAD + FRAME_PAD_X + g * (NODE_W + COL_GAP) + NODE_W + COL_GAP / 2
  }

  // Spread outgoing/incoming ports slightly when multiple edges attach to same node
  const outBySrc = new Map()
  const inByDst = new Map()
  for (const e of edges) {
    if (!outBySrc.has(e.source)) outBySrc.set(e.source, [])
    outBySrc.get(e.source).push(e)
    if (!inByDst.has(e.target)) inByDst.set(e.target, [])
    inByDst.get(e.target).push(e)
  }
  for (const list of outBySrc.values()) {
    list.sort((a, b) => (nodeMap.get(a.target)?.cx ?? 0) - (nodeMap.get(b.target)?.cx ?? 0))
  }
  for (const list of inByDst.values()) {
    list.sort((a, b) => (nodeMap.get(a.source)?.cx ?? 0) - (nodeMap.get(b.source)?.cx ?? 0))
  }

  const portOffset = (list, edge) => {
    const n = list.length
    if (n <= 1) return 0
    const idx = list.indexOf(edge)
    const span = Math.min(NODE_W * 0.56, (n - 1) * 20)
    return -span / 2 + (span * idx) / (n - 1)
  }

  // Helper: does any node strictly between rowA and rowB block vertical line x?
  const isBlocked = (x, rowA, rowB) => {
    const lo = Math.min(rowA, rowB)
    const hi = Math.max(rowA, rowB)
    for (const n of nodes) {
      if (n.rowIdx > lo && n.rowIdx < hi) {
        if (x > n.x - 6 && x < n.x + n.w + 6) return true
      }
    }
    return false
  }

  // Track lane usage for horizontal channels and vertical gutters to avoid overlap
  // Keep horizontal lanes strictly clamped inside the row gap so lines never cross a node box
  const channelUsage = new Map()
  const nextChannelOffset = (key, maxSpan = 10) => {
    const count = channelUsage.get(key) ?? 0
    channelUsage.set(key, count + 1)
    if (count === 0) return 0
    const raw = Math.ceil(count / 2) * 3.5
    const clamped = raw <= maxSpan ? raw : (raw % maxSpan)
    return count % 2 === 1 ? -clamped : clamped
  }

  const gutterUsage = new Map()
  const nextGutterOffset = (gIdx) => {
    const count = gutterUsage.get(gIdx) ?? 0
    gutterUsage.set(gIdx, count + 1)
    if (count === 0) return 0
    const raw = Math.ceil(count / 2) * 3.5
    const clamped = raw <= 7 ? raw : (raw % 7)
    return count % 2 === 1 ? -clamped : clamped
  }

  // Route each edge cleanly top-to-bottom
  const routedEdges = []
  // Route short/direct edges first, then longer bypass edges
  const sortedEdges = [...edges].sort((a, b) => {
    const sa = nodeMap.get(a.source)
    const ta = nodeMap.get(a.target)
    const sb = nodeMap.get(b.source)
    const tb = nodeMap.get(b.target)
    return Math.abs(ta.rowIdx - sa.rowIdx) - Math.abs(tb.rowIdx - sb.rowIdx)
  })

  for (const e of sortedEdges) {
    const src = nodeMap.get(e.source)
    const dst = nodeMap.get(e.target)
    if (!src || !dst) continue

    const sx = src.cx + portOffset(outBySrc.get(e.source), e)
    const sy = src.y + src.h
    const tx = dst.cx + portOffset(inByDst.get(e.target), e)
    const ty = dst.y

    const srcRowBelowTop = rowBounds[src.rowIdx + 1]?.top ?? sy + SUBROW_GAP
    const dstRowAboveBottom = rowBounds[dst.rowIdx - 1]?.bottom ?? ty - SUBROW_GAP
    const exitMidBase = (sy + srcRowBelowTop) / 2
    const entryMidBase = (dstRowAboveBottom + ty) / 2

    const exitMax = Math.max(4, Math.floor((srcRowBelowTop - sy) / 2) - 6)
    const entryMax = Math.max(4, Math.floor((ty - dstRowAboveBottom) / 2) - 6)

    let pts
    if (dst.rowIdx === src.rowIdx + 1) {
      // Adjacent rows: crisp single step
      if (Math.abs(sx - tx) < 1) {
        pts = [{ x: sx, y: sy }, { x: tx, y: ty }]
      } else {
        const midY = exitMidBase + nextChannelOffset(`r:${src.rowIdx}`, exitMax)
        pts = [
          { x: sx, y: sy },
          { x: sx, y: midY },
          { x: tx, y: midY },
          { x: tx, y: ty },
        ]
      }
    } else if (dst.rowIdx > src.rowIdx + 1 && !isBlocked(tx, src.rowIdx, dst.rowIdx) && Math.abs(sx - tx) < NODE_W * 0.65 && !isBlocked(sx, src.rowIdx, dst.rowIdx)) {
      // Multi-row straight clear drop
      const midY = exitMidBase + nextChannelOffset(`r:${src.rowIdx}`, exitMax)
      pts = [
        { x: sx, y: sy },
        { x: sx, y: midY },
        { x: tx, y: midY },
        { x: tx, y: ty },
      ]
    } else if (dst.rowIdx > src.rowIdx) {
      // Multi-row edge: route down an unobstructed column gutter!
      const candidateGutters = []
      const minCol = Math.min(src.col, dst.col)
      const maxCol = Math.max(src.col, dst.col)
      // Prefer gutters nearest the midpoint between source and target columns
      for (let g = -1; g < gridCols; g++) {
        candidateGutters.push(g)
      }
      candidateGutters.sort((a, b) => {
        const mid = (src.col + dst.col) / 2 - 0.5
        const inSpanA = a >= minCol - 1 && a <= maxCol ? 0 : 1
        const inSpanB = b >= minCol - 1 && b <= maxCol ? 0 : 1
        if (inSpanA !== inSpanB) return inSpanA - inSpanB
        return Math.abs(a - mid) - Math.abs(b - mid)
      })
      const gIdx = candidateGutters[0]
      const gx = gutterX(gIdx) + nextGutterOffset(gIdx)
      const yExit = exitMidBase + nextChannelOffset(`r:${src.rowIdx}`, exitMax)
      const yEntry = entryMidBase + nextChannelOffset(`e:${dst.rowIdx}`, entryMax)
      pts = [
        { x: sx, y: sy },
        { x: sx, y: yExit },
        { x: gx, y: yExit },
        { x: gx, y: yEntry },
        { x: tx, y: yEntry },
        { x: tx, y: ty },
      ]
    } else {
      // Same row (rare fallback — e.g. if a coreq shares a row)
      const yLoop = src.y + src.h + 16
      pts = [
        { x: sx, y: sy },
        { x: sx, y: yLoop },
        { x: tx, y: yLoop },
        { x: tx, y: ty },
      ]
    }

    routedEdges.push({
      ...e,
      d: roundedPath(pts, 6),
    })
  }

  return {
    frames,
    nodes,
    nodeMap,
    edges: routedEdges,
    width: totalW,
    height: totalH,
  }
})

// Highlight full ancestor (prerequisites) and descendant (unlocks) subtree on hover or select
const activeCode = computed(() => hoveredCode.value ?? selectedCode.value)

const relatedSet = computed(() => {
  const focus = activeCode.value
  if (!focus) return null
  const nodes = new Set([focus])
  const edgeIds = new Set()
  const edges = visibleEdges.value

  // Walk ancestors (upstream prerequisites)
  const upStack = [focus]
  const seenUp = new Set([focus])
  while (upStack.length > 0) {
    const cur = upStack.pop()
    for (const e of edges) {
      if (e.target === cur) {
        edgeIds.add(e.id)
        nodes.add(e.source)
        if (!seenUp.has(e.source)) {
          seenUp.add(e.source)
          upStack.push(e.source)
        }
      }
    }
  }

  // Walk descendants (downstream unlocked courses)
  const downStack = [focus]
  const seenDown = new Set([focus])
  while (downStack.length > 0) {
    const cur = downStack.pop()
    for (const e of edges) {
      if (e.source === cur) {
        edgeIds.add(e.id)
        nodes.add(e.target)
        if (!seenDown.has(e.target)) {
          seenDown.add(e.target)
          downStack.push(e.target)
        }
      }
    }
  }

  return { nodes, edgeIds }
})

const selectedCourse = computed(() => {
  if (!selectedCode.value) return null
  return coursesByCode.value.get(selectedCode.value) ?? null
})

const selectedIncoming = computed(() => {
  if (!selectedCode.value) return []
  return graphData.edges
    .filter((e) => e.target === selectedCode.value)
    .map((e) => ({ ...e, course: coursesByCode.value.get(e.source) }))
    .filter((e) => e.course)
})

const selectedOutgoing = computed(() => {
  if (!selectedCode.value) return []
  return graphData.edges
    .filter((e) => e.source === selectedCode.value)
    .map((e) => ({ ...e, course: coursesByCode.value.get(e.target) }))
    .filter((e) => e.course)
})

function selectNode(code) {
  const c = coursesByCode.value.get(code)
  if (c && !visibleCodeSet.value.has(code)) {
    const l = courseLayer(c, program.value)
    if (l === 5) showElectives.value = true
  }
  selectedCode.value = code
  inspectorOpen.value = true
}

function clearSelection() {
  selectedCode.value = null
  inspectorOpen.value = false
}

function closeInspector() {
  inspectorOpen.value = false
  selectedCode.value = null
}

function fitToWidth() {
  const el = viewportRef.value
  if (!el) return
  const avail = el.clientWidth - 24
  if (avail <= 0) return
  const ratio = Math.min(1.0, Math.max(0.45, avail / layout.value.width))
  zoom.value = Math.round(ratio * 100) / 100
}

function adjustZoom(delta) {
  zoom.value = Math.round(Math.min(1.4, Math.max(0.45, zoom.value + delta)) * 100) / 100
}

function edgeClass(e) {
  const rel = relatedSet.value
  const classes = ['cm-edge']
  if (e.kind !== 'req') classes.push('is-dashed')
  if (rel) {
    if (rel.edgeIds.has(e.id)) classes.push('is-highlighted')
    else classes.push('is-dimmed')
  }
  return classes
}

function nodeClass(n) {
  const rel = relatedSet.value
  const classes = ['cm-node']
  if (n.code === selectedCode.value) classes.push('is-selected')
  if (n.code === hoveredCode.value) classes.push('is-hovered')
  if (n.layer === 5) classes.push('is-elective')
  if (rel && !rel.nodes.has(n.code)) classes.push('is-dimmed')
  return classes
}

function yearLabel(c) {
  const cs = c.csYear ? (c.csYear <= 4 ? `CS Y${c.csYear}` : 'CS Elect') : null
  const it = c.itYear ? (c.itYear <= 4 ? `IT Y${c.itYear}` : 'IT Elect') : null
  return [cs, it].filter(Boolean).join(' · ') || '—'
}

function onKeyDown(ev) {
  if (ev.key === 'Escape') {
    selectedCode.value = null
    hoveredCode.value = null
    inspectorOpen.value = false
  }
}

function isElectiveInView(code) {
  const c = coursesByCode.value.get(code)
  if (!c) return false
  return courseLayer(c, program.value) === 5
}

watch(program, () => {
  selectedCode.value = null
  hoveredCode.value = null
  inspectorOpen.value = false
  requestAnimationFrame(() => fitToWidth())
})

watch(showElectives, () => {
  if (selectedCode.value && !visibleCodeSet.value.has(selectedCode.value)) {
    selectedCode.value = null
  }
  requestAnimationFrame(() => fitToWidth())
})

onMounted(() => {
  // Read optional URL hash (#cs, #it, #all)
  const hash = window.location.hash.replace('#', '').toLowerCase()
  if (hash === 'cs' || hash === 'it' || hash === 'all') {
    program.value = hash
  }
  fitToWidth()
  window.addEventListener('resize', fitToWidth)
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('resize', fitToWidth)
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
  <div class="cm-shell">
    <div class="cm-workspace">
      <div class="cm-canvas-wrap">
        <div class="cm-float-left" role="tablist" aria-label="Program">
          <button
            type="button"
            role="tab"
            :aria-selected="program === 'cs'"
            :class="['cm-tab', { 'is-active': program === 'cs' }]"
            @click="program = 'cs'"
          >
            CS
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="program === 'it'"
            :class="['cm-tab', { 'is-active': program === 'it' }]"
            @click="program = 'it'"
          >
            IT
          </button>
        </div>

        <div class="cm-float-right">
          <div class="cm-zoom">
            <button type="button" class="cm-btn" aria-label="Zoom out" @click="adjustZoom(-0.1)">−</button>
            <button type="button" class="cm-btn" title="Fit to width" @click="fitToWidth">{{ Math.round(zoom * 100) }}%</button>
            <button type="button" class="cm-btn" aria-label="Zoom in" @click="adjustZoom(0.1)">+</button>
          </div>
        </div>

        <div
          ref="viewportRef"
          class="cm-canvas"
          @click.self="clearSelection"
        >
          <div
            class="cm-stage-sizer"
            :style="{
              width: `${Math.ceil(layout.width * zoom)}px`,
              height: `${Math.ceil(layout.height * zoom)}px`,
            }"
            @click.self="clearSelection"
          >
            <div
              class="cm-stage"
              :style="{
                width: `${layout.width}px`,
                height: `${layout.height}px`,
                transform: `scale(${zoom})`,
              }"
              @click.self="clearSelection"
            >
              <!-- Year Layer Frames -->
              <div
                v-for="frame in layout.frames"
                :key="frame.id"
                class="cm-frame"
                :style="{
                  left: `${frame.x}px`,
                  top: `${frame.y}px`,
                  width: `${frame.w}px`,
                  height: `${frame.h}px`,
                }"
              >
                <div class="cm-frame-header">
                  <span class="cm-frame-label">{{ frame.label }}</span>
                </div>
              </div>

              <!-- Dependency Connectors (orthogonal smoothstep SVG) -->
              <svg
                class="cm-edges"
                :width="layout.width"
                :height="layout.height"
                :viewBox="`0 0 ${layout.width} ${layout.height}`"
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="cm-arrow"
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" class="cm-arrow-head" />
                  </marker>
                  <marker
                    id="cm-arrow-hi"
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" class="cm-arrow-head is-hi" />
                  </marker>
                </defs>
                <path
                  v-for="e in layout.edges"
                  :key="e.id"
                  :d="e.d"
                  :class="edgeClass(e)"
                  :marker-end="relatedSet && relatedSet.edgeIds.has(e.id) ? 'url(#cm-arrow-hi)' : 'url(#cm-arrow)'"
                />
              </svg>

              <!-- Course Nodes -->
              <button
                v-for="n in layout.nodes"
                :key="n.code"
                type="button"
                :class="nodeClass(n)"
                :style="{
                  left: `${n.x}px`,
                  top: `${n.y}px`,
                  width: `${n.w}px`,
                  height: `${n.h}px`,
                }"
                :title="`${n.code} — ${n.name}`"
                @mouseenter="hoveredCode = n.code"
                @mouseleave="hoveredCode = null"
                @focus="hoveredCode = n.code"
                @blur="hoveredCode = null"
                @click="selectNode(n.code)"
              >
                <div class="cm-node-top">
                  <span class="cm-node-code">{{ n.code }}</span>
                  <span v-if="n.hasSyllabus" class="cm-syl-dot" title="Syllabus PDF available" />
                  <span v-else-if="n.standing" class="cm-node-standing">{{ n.standing === 'Senior' ? 'Sr' : 'Jr' }}</span>
                </div>
                <div class="cm-node-name">{{ n.name }}</div>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Compact Right Inspector -->
      <aside v-if="inspectorOpen && selectedCourse" class="cm-inspector" aria-label="Course details">
        <div class="cm-inspector-body">
          <div class="cm-inspector-top">
            <span class="cm-inspector-code">{{ selectedCourse.code }}</span>
            <div class="cm-inspector-actions">
              <a
                class="cm-icon-link"
                :href="withBase(selectedCourse.href)"
                title="Open course page"
                aria-label="Open course page"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
              </a>
              <button
                type="button"
                class="cm-icon-btn"
                title="Close"
                aria-label="Close"
                @click="closeInspector"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>
          <div class="cm-inspector-title">{{ selectedCourse.name }}</div>

          <dl class="cm-details">
            <div class="cm-detail-row">
              <dt>Program</dt>
              <dd class="mono">{{ yearLabel(selectedCourse) }}</dd>
            </div>
            <div class="cm-detail-row">
              <dt>Syllabus</dt>
              <dd class="mono">
                {{ selectedCourse.hasSyllabus ? `Yes (${selectedCourse.syllabusCount} PDF${selectedCourse.syllabusCount === 1 ? '' : 's'})` : 'None' }}
              </dd>
            </div>
            <div class="cm-detail-row">
              <dt>Difficulty</dt>
              <dd class="mono">{{ selectedCourse.difficulty }}</dd>
            </div>
            <div class="cm-detail-row">
              <dt>Prereq</dt>
              <dd>{{ selectedCourse.prerequisitesRaw }}</dd>
            </div>
            <div v-if="selectedCourse.corequisitesRaw" class="cm-detail-row">
              <dt>Coreq</dt>
              <dd>{{ selectedCourse.corequisitesRaw }}</dd>
            </div>
            <div v-if="selectedCourse.antirequisitesRaw" class="cm-detail-row">
              <dt>Antireq</dt>
              <dd>{{ selectedCourse.antirequisitesRaw }}</dd>
            </div>
          </dl>

          <div v-if="selectedIncoming.length > 0" class="cm-section">
            <div class="cm-section-label">Prerequisites ({{ selectedIncoming.length }})</div>
            <ul class="cm-link-list">
              <li v-for="e in selectedIncoming" :key="e.id">
                <button type="button" class="cm-link-row" @click="selectNode(e.course.code)">
                  <span class="cm-link-code">{{ e.course.code }}</span>
                  <span class="cm-link-name">{{ e.course.name }}</span>
                  <span class="cm-link-kind">{{ e.kind === 'req' ? 'req' : e.kind }}</span>
                </button>
              </li>
            </ul>
          </div>

          <div v-if="selectedOutgoing.length > 0" class="cm-section">
            <div class="cm-section-label">Unlocks ({{ selectedOutgoing.length }})</div>
            <ul class="cm-link-list">
              <li v-for="e in selectedOutgoing" :key="e.id">
                <button type="button" class="cm-link-row" @click="selectNode(e.course.code)">
                  <span class="cm-link-code">{{ e.course.code }}</span>
                  <span class="cm-link-name">{{ e.course.name }}</span>
                  <span class="cm-link-kind">{{ isElectiveInView(e.course.code) ? 'elect' : (e.kind === 'req' ? 'req' : e.kind) }}</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.cm-shell {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--vp-nav-height));
  min-height: 540px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
}

.cm-canvas-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
}

.cm-float-left {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 15;
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  overflow: hidden;
}

.cm-float-right {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 15;
  display: inline-flex;
  align-items: center;
}

.cm-tabs {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  overflow: hidden;
}

.cm-tab {
  appearance: none;
  background: transparent;
  border: 0;
  color: var(--vp-c-text-2);
  cursor: pointer;
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  padding: 4px 10px;
}

.cm-tab + .cm-tab {
  border-left: 1px solid var(--vp-c-divider);
}

.cm-tab:hover {
  color: var(--vp-c-text-1);
}

.cm-tab.is-active {
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-weight: 600;
}

.cm-syl-dot {
  display: inline-block;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--vp-c-brand-1);
  opacity: 0.7;
  flex-shrink: 0;
}

.cm-zoom {
  display: inline-flex;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  overflow: hidden;
}

.cm-zoom .cm-btn {
  border: 0;
  border-radius: 0;
}

.cm-zoom .cm-btn + .cm-btn {
  border-left: 1px solid var(--vp-c-divider);
}

.cm-btn {
  appearance: none;
  background: transparent;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  color: var(--vp-c-text-2);
  cursor: pointer;
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  padding: 4px 9px;
}

.cm-btn:hover {
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft);
}

.cm-workspace {
  display: flex;
  flex: 1;
  min-height: 0;
}

.cm-canvas {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding-top: 32px;
  background-color: var(--vp-c-bg-alt);
  background-image: radial-gradient(rgba(0, 0, 0, 0.055) 1px, transparent 1px);
  background-size: 24px 24px;
}

.dark .cm-canvas {
  background-image: radial-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px);
}

.cm-stage-sizer {
  position: relative;
  margin: 0 auto;
}

.cm-stage {
  position: relative;
  transform-origin: top left;
}

.cm-frame {
  position: absolute;
  border-left: 1px solid rgba(0, 0, 0, 0.1);
  pointer-events: none;
}

.dark .cm-frame {
  border-left-color: rgba(255, 255, 255, 0.09);
}

.cm-frame-header {
  position: absolute;
  top: 0;
  left: -46px;
  height: 100%;
  display: flex;
  align-items: center;
}

.cm-frame-label {
  font-family: var(--vp-font-family-mono);
  font-size: 10px;
  font-weight: 500;
  color: var(--vp-c-text-2);
  opacity: 0.55;
  letter-spacing: 0.03em;
  white-space: nowrap;
}

.cm-edges {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.cm-edge {
  fill: none;
  stroke: #8f96a3;
  stroke-opacity: 0.72;
  stroke-width: 1.25;
  transition: opacity 120ms ease, stroke 120ms ease;
}

.dark .cm-edge {
  stroke: #5b6474;
  stroke-opacity: 0.85;
}

.cm-edge.is-dashed {
  stroke-dasharray: 4 3;
}

.cm-edge.is-highlighted {
  stroke: var(--vp-c-brand-1);
  stroke-opacity: 1;
  stroke-width: 1.75;
}

.cm-edge.is-dimmed {
  opacity: 0.14;
}

.cm-arrow-head {
  fill: #8f96a3;
  fill-opacity: 0.85;
}

.dark .cm-arrow-head {
  fill: #5b6474;
  fill-opacity: 0.95;
}

.cm-arrow-head.is-hi {
  fill: var(--vp-c-brand-1);
  fill-opacity: 1;
}

.cm-node {
  position: absolute;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  padding: 0 11px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  text-align: left;
  cursor: pointer;
  transition: opacity 120ms ease, border-color 120ms ease, background 120ms ease;
}

.cm-node:hover,
.cm-node.is-hovered {
  border-color: var(--vp-c-brand-1);
}

.cm-node.is-selected {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.cm-node.is-elective {
  border-style: dashed;
}

.cm-node.is-dimmed {
  opacity: 0.24;
}

.cm-node-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.cm-node-code {
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  white-space: nowrap;
}

.cm-node-standing {
  font-family: var(--vp-font-family-mono);
  font-size: 9px;
  color: var(--vp-c-text-2);
}

.cm-node-name {
  width: 100%;
  margin-top: 2px;
  font-size: 11px;
  line-height: 1.25;
  color: var(--vp-c-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Inspector */
.cm-inspector {
  width: 280px;
  flex-shrink: 0;
  border-left: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.cm-inspector-body {
  padding: 12px 14px;
}

.cm-inspector-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cm-inspector-code {
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  color: var(--vp-c-text-2);
}

.cm-inspector-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.cm-icon-link,
.cm-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--vp-c-text-2);
  cursor: pointer;
  padding: 0;
}

.cm-icon-link {
  color: var(--vp-c-brand-1);
}

.dark .cm-icon-link {
  color: #7dd3fc;
}

.cm-icon-link:hover {
  background: var(--vp-c-bg-soft);
}

.dark .cm-icon-link:hover {
  color: #bae6fd;
}

.cm-icon-btn:hover {
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft);
}

.cm-inspector-title {
  margin-top: 2px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--vp-c-text-1);
}

.cm-details {
  margin: 12px 0 0;
  border-top: 1px solid var(--vp-c-divider);
}

.cm-detail-row {
  display: grid;
  grid-template-columns: 64px 1fr;
  gap: 8px;
  padding: 7px 0;
  border-bottom: 1px solid var(--vp-c-divider);
  font-size: 11px;
}

.cm-detail-row dt {
  color: var(--vp-c-text-2);
}

.cm-detail-row dd {
  margin: 0;
  color: var(--vp-c-text-1);
  word-break: break-word;
}

.mono {
  font-family: var(--vp-font-family-mono);
}

.cm-section {
  margin-top: 14px;
}

.cm-section-label {
  margin-bottom: 6px;
  font-family: var(--vp-font-family-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--vp-c-text-2);
}

.cm-link-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--vp-c-divider);
}

.cm-link-row {
  width: 100%;
  display: grid;
  grid-template-columns: 66px 1fr auto;
  gap: 6px;
  align-items: center;
  appearance: none;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--vp-c-divider);
  padding: 6px 0;
  text-align: left;
  cursor: pointer;
  font-size: 11px;
  color: var(--vp-c-text-1);
}

.cm-link-row:hover .cm-link-name {
  color: var(--vp-c-brand-1);
}

.cm-link-code {
  font-family: var(--vp-font-family-mono);
  font-size: 10px;
  color: var(--vp-c-text-2);
  white-space: nowrap;
}

.cm-link-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cm-link-kind {
  font-family: var(--vp-font-family-mono);
  font-size: 9px;
  color: var(--vp-c-text-2);
}

@media (max-width: 900px) {
  .cm-inspector {
    position: fixed;
    top: var(--vp-nav-height);
    right: 0;
    bottom: 0;
    z-index: 30;
    width: min(300px, 88vw);
  }
}
</style>
