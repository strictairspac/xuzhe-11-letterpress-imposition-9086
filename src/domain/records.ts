import type { Field, Item } from '../core/types'

// 纸样实测行字段：行序按纸样自上而下；印迹宽度必测；行位置允许漏测（留空）。
export const fields: Field[] = [
  { key: 'order', label: '纸样行序', type: 'number', min: 1, max: 100 },
  { key: 'width', label: '实测印迹宽度', type: 'number', unit: '点', min: 1, max: 600 },
  { key: 'position', label: '实测行位置', type: 'number', unit: '点', min: 0, max: 600, optional: true },
]

// 裁边后的对账种子数据：位置整体较锁版版线偏移 6 点；两条 92 点等宽行都只量得到宽度。
export const seedRecords: Item[] = [
  { id: 'S1', name: '题头行', group: '节目卡纸样', values: { order: 1, width: 96, position: 14 }, note: '题头印迹清晰，位置可量。' },
  { id: 'S2', name: '团体日期行', group: '节目卡纸样', values: { order: 2, width: 88, position: 32 }, note: '左侧裁边毛糙，取印迹中线位置。' },
  { id: 'S3', name: '第一折行', group: '节目卡纸样', values: { order: 3, width: 92, position: '' }, note: '裁边后位置刻度缺失，只量得印迹宽度。' },
  { id: 'S4', name: '第二折行', group: '节目卡纸样', values: { order: 4, width: 84, position: 68 }, note: '位置与宽度均已复量。' },
  { id: 'S5', name: '第三折行', group: '节目卡纸样', values: { order: 5, width: 92, position: '' }, note: '与第一折同宽且同样漏测位置，认行时需要区分。' },
  { id: 'S6', name: '落款行', group: '节目卡纸样', values: { order: 6, width: 80, position: 104 }, note: '版底落款，位置可量。' },
]
