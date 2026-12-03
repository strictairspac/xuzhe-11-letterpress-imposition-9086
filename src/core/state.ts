import { fields, seedRecords } from '../domain/records'
import { readState, writeState } from './storage'
import { createSnapshot } from './snapshots'
import { validateFields } from './validation'
import type { Item, Parameters, Role, Scenario, State } from './types'

// 漏测的行位置在录入层统一归一为 null，避免空串混入数值运算。
function normalize(source: Item): Item {
  const values = { ...source.values }
  if (values.position === '' || values.position === undefined) values.position = null
  return { ...source, name: source.name.trim(), group: source.group.trim(), values }
}

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator' }
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始测量。'
      const item = normalize(source)
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始测量。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    // 录入中断后恢复：已存测量随浏览器存储自动恢复；批次补丁用于演示补量后重算。
    applyScenario(scenario: Scenario) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      if (!scenario.patches) return ''
      const items = current.items.map(item => {
        const patch = scenario.patches?.[item.id]
        if (!patch) return item
        const values = { ...item.values }
        if ('position' in patch) values.position = patch.position === undefined ? null : patch.position
        return { ...item, values }
      })
      return commit({ ...current, items })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条纸样测量。'
      try {
        const run = createSnapshot(items, parameters, scenario)
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '对账未完成，请检查当前测量数据。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份对账记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
