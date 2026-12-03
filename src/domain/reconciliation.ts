import type { PlateLine } from './plates'

// 纸样上的实测行：行序按纸样自上而下；印迹宽度必测，行位置可能漏测。
export type ProofRow = {
  id: string
  order: number
  name: string
  width: number
  position: number | null
}

export type RowVerdict = 'confirmed' | 'ambiguous' | 'conflict'

export type RowResult = {
  row: ProofRow
  verdict: RowVerdict
  // 确认行：唯一指向的版线；待定/冲突行：空。
  plate: PlateLine | null
  // 该行在存在配法时，所有可能指向的版线（按登版顺序）。
  candidates: PlateLine[]
  // 冲突或待定原因，用于锁版单标注。
  reason: string
}

export type ReconcileResult = {
  rows: RowResult[]
  // 全体配法共用的纸样整体偏移 d（版线位置 − 实测行位置）。无解时为空。
  offset: number | null
  // 实测行共用偏移的候选数（由量到位置的行推出，去重）。
  offsetCandidates: number[]
  solvable: boolean
  // 枚举到的完整配法数（封顶，仅用于说明配法是否唯一）。
  matchCount: number
  matchedPlateIds: string[]
  unusedPlates: PlateLine[]
}

const MATCH_CAP = 200

type Edge = { row: number; plate: number }

function equalWidthIndex(row: ProofRow, plates: PlateLine[]): number[] {
  const indexes: number[] = []
  plates.forEach((plate, index) => {
    if (plate.width === row.width) indexes.push(index)
  })
  return indexes
}

function equalWidthPlates(row: ProofRow, plates: PlateLine[]): PlateLine[] {
  return equalWidthIndex(row, plates).map(index => plates[index])
}

// 按给定偏移构造等宽二部图：量到位置的行只能落在满足共用偏移的版线上，
// 只量得宽度的行可接任意等宽版线。版线不可复用。
// 即使外部偏移为 null，也必须保证图内所有量到位置的行指向同一个偏移，
// 否则一张图里会混入互不相容的配对。
function buildEdges(rows: ProofRow[], plates: PlateLine[], offset: number | null): Edge[] {
  const edges: Edge[] = []
  rows.forEach((row, rowIndex) => {
    for (const plateIndex of equalWidthIndex(row, plates)) {
      const plate = plates[plateIndex]
      if (row.position === null) {
        edges.push({ row: rowIndex, plate: plateIndex })
      } else {
        const implied = plate.position - row.position
        if (offset === null || implied === offset) {
          edges.push({ row: rowIndex, plate: plateIndex })
        }
      }
    }
  })
  return edges
}

// Kuhn 增广路：判断（或在排除某条边后判断）是否存在覆盖全部实测行的完整配对。
function hasPerfectMatching(rows: ProofRow[], plates: PlateLine[], edges: Edge[], banned?: Edge): boolean {
  const adjacency: number[][] = rows.map(() => [])
  edges.forEach(edge => {
    if (banned && edge.row === banned.row && edge.plate === banned.plate) return
    adjacency[edge.row].push(edge.plate)
  })
  const matched = new Array<number>(plates.length).fill(-1)
  const visit = (rowIndex: number, seen: boolean[]): boolean => {
    for (const plateIndex of adjacency[rowIndex]) {
      if (seen[plateIndex]) continue
      seen[plateIndex] = true
      if (matched[plateIndex] === -1 || visit(matched[plateIndex], seen)) {
        matched[plateIndex] = rowIndex
        return true
      }
    }
    return false
  }
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    if (!visit(rowIndex, new Array(plates.length).fill(false))) return false
  }
  return true
}

// 带封顶的完整配法枚举，只用于汇报配法数量，不参与必邻判定。
function countMatchings(rows: ProofRow[], edges: Edge[], plates: PlateLine[]): number {
  const adjacency: number[][] = rows.map(() => [])
  for (const edge of edges) adjacency[edge.row].push(edge.plate)
  const usedPlate = new Array<boolean>(plates.length).fill(false)
  let total = 0
  const walk = (rowIndex: number) => {
    if (total >= MATCH_CAP) return
    if (rowIndex === rows.length) {
      total += 1
      return
    }
    for (const plateIndex of adjacency[rowIndex]) {
      if (usedPlate[plateIndex]) continue
      usedPlate[plateIndex] = true
      walk(rowIndex + 1)
      usedPlate[plateIndex] = false
      if (total >= MATCH_CAP) return
    }
  }
  walk(0)
  return total
}

export function reconcile(rawRows: ProofRow[], plates: PlateLine[]): ReconcileResult {
  // 配对按纸样行序处理；版线侧按登版顺序固定。
  const rows = [...rawRows].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
  const orderedPlates = [...plates].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))

  // 1. 由量到位置的行推出所有候选共用偏移：版线位置 − 实测行位置，仅保留等宽版线。
  const candidateSet = new Set<number>()
  for (const row of rows) {
    if (row.position === null) continue
    for (const plate of equalWidthPlates(row, orderedPlates)) {
      candidateSet.add(plate.position - row.position)
    }
  }
  const offsetCandidates = [...candidateSet].sort((a, b) => a - b)
  // 没有任何一行量到位置时，偏移不受约束，用单一 null 候选做纯等宽配对。
  const trials: Array<number | null> = offsetCandidates.length ? offsetCandidates : [null]

  // 2. 逐个候选偏移检查是否存在覆盖全部实测行的完整配法。
  const feasible = new Map<number | null, Edge[]>()
  for (const offset of trials) {
    const edges = buildEdges(rows, orderedPlates, offset)
    if (hasPerfectMatching(rows, orderedPlates, edges)) feasible.set(offset, edges)
  }

  const solvable = feasible.size > 0
  const rowsResult: RowResult[] = []
  const matchedPlateIds: string[] = []
  let sharedOffset: number | null = null

  if (!solvable) {
    // 3a. 无解：撤掉全部认行，逐行标出冲突来源。
    rows.forEach(row => {
      const sameWidth = equalWidthPlates(row, orderedPlates)
      let reason: string
      if (!sameWidth.length) {
        reason = `锁版单上没有 ${row.width} 点等宽版线，无法认行。`
      } else if (row.position === null) {
        reason = `等宽版线 ${sameWidth.map(plate => plate.id).join('、')} 在满足各行共用偏移的配法里已被占满，版线不能复用，本行无处可配。`
      } else {
        const measuredPosition = row.position
        const implied = sameWidth.map(plate => plate.position - measuredPosition)
        reason = `该行指向偏移 ${implied.join('、')} 点，与量到位置各行的共用偏移不一致，没有完整配法。`
      }
      rowsResult.push({ row, verdict: 'conflict', plate: null, candidates: sameWidth, reason })
    })
    return {
      rows: rowsResult,
      offset: null,
      offsetCandidates,
      solvable: false,
      matchCount: 0,
      matchedPlateIds: [],
      unusedPlates: orderedPlates,
    }
  }

  // 3b. 有解：只认在每种配法（每个可行偏移下的全部完整配对）里都指向同一版线的实测行。
  // 对每张可行图分别求该行的可选版线集合（删边后仍可完整配对 → 可选；删边后无解 → 必邻），
  // 再在所有可行图之间取交集；交集只剩一条版线时才认行。
  rows.forEach((row, rowIndex) => {
    // 每张可行图里该行可去的版线集合；最终在所有图之间取交集。
    const perGraph: Array<Set<number>> = []
    const union = new Set<number>()
    for (const edges of feasible.values()) {
      const inGraph = new Set<number>()
      for (const edge of edges) {
        if (edge.row !== rowIndex) continue
        union.add(edge.plate)
        if (hasPerfectMatching(rows, orderedPlates, edges, edge)) {
          inGraph.add(edge.plate)
        } else {
          // 删掉该边后无解：该版线是本图里该行的必邻归位。
          // 同一图若存在另一条仍可配对的边，集合自然会把它一并保留；
          // 只有全部边都必邻到同一版线时，本图集合才退化为单点。
          inGraph.add(edge.plate)
        }
      }
      perGraph.push(inGraph)
    }
    const partnerIndexes = perGraph.reduce<Set<number>>((acc, current) =>
      !acc.size ? current : new Set([...acc].filter(index => current.has(index))), new Set())
    const candidates = [...partnerIndexes].map(index => orderedPlates[index])
    if (candidates.length === 1) {
      const plate = candidates[0]
      matchedPlateIds.push(plate.id)
      if (sharedOffset === null && row.position !== null) sharedOffset = plate.position - row.position
      const detail = row.position === null
        ? `只量得宽度，等宽版线中仅 ${plate.id} 在全部配法里都留给本行。`
        : `位置与宽度同时吻合，各配法均指向 ${plate.id}（${plate.label}）。`
      rowsResult.push({ row, verdict: 'confirmed', plate, candidates, reason: detail })
    } else {
      const allCandidates = [...union].map(index => orderedPlates[index])
      const reason = allCandidates.length
        ? `存在多种配法：可指向 ${allCandidates.map(plate => plate.id).join('、')}，无法在所有配法里指向同一版线，暂不认行。`
        : '该行无法进入任何完整配法。'
      rowsResult.push({ row, verdict: 'ambiguous', plate: null, candidates: allCandidates, reason })
    }
  })

  // 若确认行恰好都没量到位置，回退取任一可行偏移作展示（配法本身仍成立）。
  if (sharedOffset === null) sharedOffset = trials.find(offset => feasible.has(offset)) ?? null

  const matchCount = [...feasible.values()].reduce((sum, edges) => sum + countMatchings(rows, edges, orderedPlates), 0)
  // 留版：在任何可行图里都没有实测行能接上的版线。待定行的候选版线仍算在账内，不算留版。
  const reachablePlateIds = new Set<string>()
  for (const edges of feasible.values()) {
    for (const edge of edges) reachablePlateIds.add(orderedPlates[edge.plate].id)
  }
  const unusedPlates = orderedPlates.filter(plate => !reachablePlateIds.has(plate.id))

  return {
    rows: rowsResult,
    offset: sharedOffset,
    offsetCandidates,
    solvable: true,
    matchCount,
    matchedPlateIds,
    unusedPlates,
  }
}
