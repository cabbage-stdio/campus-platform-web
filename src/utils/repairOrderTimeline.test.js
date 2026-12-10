import test from 'node:test'
import assert from 'node:assert/strict'
import { repairTimeline } from './repairOrderTimeline.js'

test('保留每轮维修和返修，按真实时间正序展示并标记维修次数', () => {
  const logs = [
    { id: 6, actionType: 'CONFIRM', createTime: '2026-12-08 15:00:00' },
    { id: 5, actionType: 'REPAIR', content: '更换部件后测试正常', createTime: '2026-12-08 14:30:00' },
    { id: 4, actionType: 'REOPEN', content: '使用后再次出现故障', createTime: '2026-12-08 13:30:00' },
    { id: 3, actionType: 'REPAIR', content: '首次检查并调试', createTime: '2026-12-08 12:30:00' },
    { id: 2, actionType: 'ACCEPT', createTime: '2026-12-08 11:30:00' },
    { id: 1, actionType: 'SUBMIT', createTime: '2026-12-08 10:30:00' },
  ]
  const original = structuredClone(logs)
  const result = repairTimeline(logs)
  assert.deepEqual(result.map(item => item.id), [1, 2, 3, 4, 5, 6])
  assert.deepEqual(result.filter(item => item.repairRound).map(item => [item.content, item.repairRound]), [['首次检查并调试', 1], ['更换部件后测试正常', 2]])
  assert.deepEqual(logs, original)
})

test('同秒日志按记录ID排序，不合并相同类型的操作', () => {
  const logs = ['90071992547409932', '90071992547409930', '90071992547409931'].map(id => ({ id, actionType: 'REASSIGN', createTime: '2026-12-08 12:00:00' }))
  assert.deepEqual(repairTimeline(logs).map(item => item.id), ['90071992547409930', '90071992547409931', '90071992547409932'])
})

test('带时区时间和北京时间使用同一顺序', () => {
  const result = repairTimeline([
    { id: 1, actionType: 'REPAIR', createTime: '2026-12-08T04:30:00Z' },
    { id: 2, actionType: 'REOPEN', createTime: '2026-12-08 12:31:00' },
  ])
  assert.deepEqual(result.map(item => item.actionType), ['REPAIR', 'REOPEN'])
})

test('空日志或缺少日志时不根据当前状态编造操作记录', () => {
  for (const logs of [undefined, null, [], {}]) assert.deepEqual(repairTimeline(logs), [])
})

test('维修记录保留派单、改派、接单、返修和提交，不混入确认与取消', () => {
  const actions = ['SUBMIT', 'DISPATCH', 'REASSIGN', 'ACCEPT', 'REPAIR', 'REOPEN', 'RETURN', 'CONFIRM', 'CANCEL', 'REJECT']
  const result = repairTimeline(actions.map((actionType, id) => ({ id, actionType, createTime: '2026-12-08 12:00:00' })))
  assert.deepEqual(result.filter(item => item.isRepairRecord).map(item => item.actionType), ['DISPATCH', 'REASSIGN', 'ACCEPT', 'REPAIR', 'REOPEN', 'RETURN'])
})

test('未知动作与缺失时间仍保留原始内容，不补造操作人或日期', () => {
  const result = repairTimeline([{ id: 1, actionType: 'UNRECOGNIZED', content: '<script>example</script>' }])
  assert.equal(result[0].label, '其他操作')
  assert.equal(result[0].content, '<script>example</script>')
  assert.equal(result[0].createTime, undefined)
  assert.equal(result[0].operatorName, undefined)
})
