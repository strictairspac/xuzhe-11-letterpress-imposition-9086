import type { Scenario } from '../core/types'

// 对账批次方案只切换演示数据，配对规则由锁版单上的版线与纸样实测行决定。
// patches 描述该批次相对当前纸样行的补量/改量，用于演示补量后重算与冲突。
export const scenarios: Scenario[] = [
  {
    name: '裁边首批对账',
    description: '纸样整体偏移 6 点，两条等宽折行只量得到宽度，恢复已存测量后直接对账。',
    values: {},
  },
  {
    name: '补量第一折位置',
    description: '补量 S3 的行位置后重算：S3 唯一归位；仍漏测的同宽 S5 保持待定，提示继续补量。',
    values: {},
    patches: { S3: { position: 50 } },
  },
  {
    name: '尾行偏移冲突',
    description: '落款行复量位置与共用偏移不一致，整批无解，撤掉认行并标出冲突。',
    values: {},
    patches: { S6: { position: 99 } },
  },
]
