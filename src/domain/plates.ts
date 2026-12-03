// 锁版时固定下来的版线：登记登版顺序、版线位置与印迹宽度（点）。
// 版线是锁版单上的参照基准，不随纸样测量修改。
export type PlateLine = {
  id: string
  order: number
  label: string
  position: number
  width: number
}

export const plateLines: PlateLine[] = [
  { id: 'L1', order: 1, label: '题头·木场下班戏', position: 20, width: 96 },
  { id: 'L2', order: 2, label: '团体与日期', position: 38, width: 88 },
  { id: 'L3', order: 3, label: '第一折 市集', position: 56, width: 92 },
  { id: 'L4', order: 4, label: '第二折 雨棚', position: 74, width: 84 },
  { id: 'L5', order: 5, label: '第三折 散场', position: 92, width: 92 },
  { id: 'L6', order: 6, label: '南岸夜排社', position: 110, width: 80 },
  // 备用窄条，本批纸样没有对应实测行，正常情况下应留在锁版单上未被认领。
  { id: 'L7', order: 7, label: '备用角标窄条', position: 128, width: 40 },
]
