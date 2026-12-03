import type { Item, Parameters, Result } from '../core/types'
import { reconcile, type ProofRow, type ReconcileResult } from './reconciliation'
import { plateLines } from './plates'

const integer = (value: unknown) => {
  const number = Number(value)
  return Number.isFinite(number) ? Math.round(number) : null
}

// 纸样实测行从录入记录里取出；漏测的位置归一为 null。
export function toProofRows(items: Item[]): { rows: ProofRow[]; invalid: Item[] } {
  const rows: ProofRow[] = []
  const invalid: Item[] = []
  for (const item of items) {
    const order = integer(item.values.order)
    const width = integer(item.values.width)
    const rawPosition = item.values.position
    const position = rawPosition === '' || rawPosition === null || rawPosition === undefined ? null : integer(rawPosition)
    if (order === null || order <= 0 || width === null || width <= 0 || (position !== null && position < 0)) {
      invalid.push(item)
      continue
    }
    rows.push({ id: item.id, order, name: item.name, width, position })
  }
  return { rows, invalid }
}

function verdictText(verdict: ReconcileResult['rows'][number]['verdict']) {
  if (verdict === 'confirmed') return '已认行'
  if (verdict === 'ambiguous') return '待定'
  return '冲突'
}

export function evaluate(items: Item[], _parameters: Parameters = {}): Result {
  const { rows, invalid } = toProofRows(items)
  const findings: Result['findings'] = []
  for (const item of invalid) {
    findings.push({ id: item.id, title: item.name, detail: '纸样行序与印迹宽度须为正整数，行位置留空表示漏测。', value: '待修正', tone: 'warn' })
  }

  if (!rows.length) {
    return {
      headline: invalid.length ? '纸样测量待修正' : '尚无纸样实测行',
      summary: '在纸样行清单录入各行的印迹宽度；量不到位置时可留空，对账时与其他行共用一个偏移。',
      metrics: [
        { label: '实测行数', value: '0', detail: '参与配对的纸样行' },
        { label: '已认行', value: '0', detail: '在全部配法中都指向同一版线' },
        { label: '版线', value: `${plateLines.length} 条`, detail: '锁版时记下位置与宽度' },
        { label: '整体偏移', value: '—', detail: '版线位置减实测行位置' },
      ],
      findings,
      plot: { title: '各行实测印迹宽度', unit: '点', variant: 'bars', marks: [] },
    }
  }

  const outcome = reconcile(rows, plateLines)
  const confirmed = outcome.rows.filter(row => row.verdict === 'confirmed').length
  const ambiguous = outcome.rows.filter(row => row.verdict === 'ambiguous').length
  const conflicts = outcome.rows.filter(row => row.verdict === 'conflict').length + invalid.length

  for (const entry of outcome.rows) {
    findings.push({
      id: entry.row.id,
      title: `${entry.row.name}（纸样第 ${entry.row.order} 行）`,
      detail: entry.reason,
      value: entry.plate ? `${verdictText(entry.verdict)} · ${entry.plate.id}` : verdictText(entry.verdict),
      tone: entry.verdict === 'confirmed' ? 'good' : 'warn',
    })
  }

  // 旧版条形图只保留认行数概览；位置与宽度的区间对照由认行配对板按刻度绘制。
  const marks = outcome.rows.map(entry => ({
    label: entry.row.id,
    value: entry.row.width,
    limit: entry.plate?.width,
    group: entry.verdict === 'confirmed' ? '已认行' : entry.verdict === 'ambiguous' ? '待定' : '冲突',
  }))

  const headline = !outcome.solvable
    ? '对账无解：已撤掉全部认行'
    : ambiguous
      ? `${ambiguous} 行存在多种配法，只认能唯一归位的实测行`
      : `${confirmed} 条实测行全部认行`
  const summary = outcome.solvable
    ? `实测行按纸样行序与登版顺序配对，等宽版线不可复用；量到位置的行共用偏移 ${outcome.offset ?? '—'} 点，共枚举配法 ${outcome.matchCount} 种。`
    : '没有覆盖全部实测行的完整配法：所有认行已撤回，请补量位置或核对印迹宽度后重算。'

  return {
    headline,
    summary,
    metrics: [
      { label: '实测行数', value: `${rows.length}`, detail: '按纸样行序参与配对' },
      { label: '已认行', value: `${confirmed} / ${rows.length}`, detail: '所有配法均指向同一版线' },
      { label: '待定/冲突', value: `${ambiguous} / ${conflicts}`, detail: `待定 ${ambiguous} 行 · 冲突 ${conflicts} 行（含待修正 ${invalid.length} 行）` },
      { label: '整体偏移', value: outcome.offset === null ? '无解' : `${outcome.offset} 点`, detail: '量到位置的行共用' },
    ],
    findings,
    plot: { title: '各行实测印迹宽度与等宽版线', unit: '点', variant: 'bars', marks },
    reconcile: outcome,
  }
}
