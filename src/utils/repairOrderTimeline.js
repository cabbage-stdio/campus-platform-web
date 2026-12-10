export const repairActions = {
  SUBMIT: { label: '提交报修', tone: 'green' },
  DISPATCH: { label: '安排维修人员', tone: 'green' },
  REASSIGN: { label: '改派维修人员', tone: 'amber' },
  ACCEPT: { label: '维修人员接单', tone: 'green' },
  RETURN: { label: '退回工单', tone: 'amber' },
  REPAIR: { label: '提交维修结果', tone: 'green' },
  REOPEN: { label: '反馈未修好', tone: 'amber' },
  CONFIRM: { label: '确认修好', tone: 'green' },
  CANCEL: { label: '取消报修', tone: 'gray' },
  REJECT: { label: '驳回报修', tone: 'red' },
}

const repairRecordActions = new Set(['DISPATCH', 'REASSIGN', 'ACCEPT', 'RETURN', 'REPAIR', 'REOPEN'])

function logTime(value) {
  if (!value) return Infinity
  const text = String(value).replace(' ', 'T')
  const time = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(text) ? text : `${text}+08:00`)
  return Number.isFinite(time) ? time : Infinity
}

// The detail API sends newest first. Keep every real event, including repeated repair rounds.
export function repairTimeline(logs) {
  if (!Array.isArray(logs)) return []
  let round = 0
  return logs.filter(log => log && typeof log === 'object').map((log, index) => ({ ...log, sourceIndex: index }))
    .sort((a, b) => {
      const aTime = logTime(a.createTime), bTime = logTime(b.createTime)
      return (aTime === bTime ? 0 : aTime - bTime) || String(a.id ?? '').localeCompare(String(b.id ?? ''), 'en', { numeric: true }) || a.sourceIndex - b.sourceIndex
    })
    .map(log => {
      const action = repairActions[log.actionType] || { label: '其他操作', tone: 'gray' }
      if (log.actionType === 'REPAIR') round++
      return { ...log, ...action, key: `${log.id ?? 'log'}-${log.sourceIndex}`, repairRound: log.actionType === 'REPAIR' ? round : null, isRepairRecord: repairRecordActions.has(log.actionType) }
    })
}
