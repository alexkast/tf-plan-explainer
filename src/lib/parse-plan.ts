import type { PlanMetadata, ResourceChange, RiskLevel } from './types'

const CRITICAL_RESOURCE_TYPES = [
  'aws_db_instance', 'aws_rds_cluster', 'aws_s3_bucket',
  'aws_eks_cluster', 'aws_dynamodb_table'
]
const WARNING_RESOURCE_TYPES = ['aws_security_group', 'aws_iam_']

function computeRiskLevel(resources: ResourceChange[]): RiskLevel {
  for (const r of resources) {
    if (r.action === 'destroy' || r.action === 'replace') {
      if (CRITICAL_RESOURCE_TYPES.some(t => r.type === t)) return 'CRITICAL'
    }
  }
  for (const r of resources) {
    if (r.action === 'destroy' || r.action === 'replace') return 'WARNING'
    if (WARNING_RESOURCE_TYPES.some(t => r.type.startsWith(t))) return 'WARNING'
  }
  if (resources.some(r => r.action === 'create' || r.action === 'update')) return 'LOW'
  return 'SAFE'
}

export function parsePlanText(text: string): PlanMetadata {
  const resources: ResourceChange[] = []

  // Match resource change lines
  const changeRegex = /# ([\w.[\]"]+) (will be (created|destroyed|updated|replaced)|must be replaced)/gm
  let match
  while ((match = changeRegex.exec(text)) !== null) {
    const address = match[1]
    const actionStr = match[3] || 'replace'
    const parts = address.split('.')
    const type = parts.slice(0, -1).join('.')
    const name = parts[parts.length - 1]
    let action: ResourceChange['action'] = 'create'
    if (actionStr === 'created') action = 'create'
    else if (actionStr === 'destroyed') action = 'destroy'
    else if (actionStr === 'updated') action = 'update'
    else if (actionStr === 'replaced' || actionStr === 'replace') action = 'replace'
    resources.push({ address, type, name, action })
  }

  // Parse summary line
  let toAdd = 0, toChange = 0, toDestroy = 0
  const summaryMatch = text.match(/Plan: (\d+) to add, (\d+) to change, (\d+) to destroy/)
  if (summaryMatch) {
    toAdd = parseInt(summaryMatch[1])
    toChange = parseInt(summaryMatch[2])
    toDestroy = parseInt(summaryMatch[3])
  }

  const noChanges = /No changes\.|Your infrastructure matches the configuration/.test(text)
  const riskLevel = noChanges ? 'SAFE' : computeRiskLevel(resources)

  return { toAdd, toChange, toDestroy, resources, riskLevel, noChanges, isJson: false }
}

export function parsePlanJson(jsonText: string): PlanMetadata {
  const data = JSON.parse(jsonText)
  const resources: ResourceChange[] = []

  const resourceChanges = data.resource_changes || []
  for (const rc of resourceChanges) {
    const actions: string[] = rc.change?.actions || []
    if (actions.includes('no-op')) continue
    let action: ResourceChange['action'] = 'create'
    if (actions.includes('create') && actions.includes('delete')) action = 'replace'
    else if (actions.includes('create')) action = 'create'
    else if (actions.includes('delete')) action = 'destroy'
    else if (actions.includes('update')) action = 'update'
    const address = rc.address || ''
    const type = rc.type || ''
    const name = rc.name || ''
    resources.push({ address, type, name, action })
  }

  const toAdd = resources.filter(r => r.action === 'create' || r.action === 'replace').length
  const toChange = resources.filter(r => r.action === 'update').length
  const toDestroy = resources.filter(r => r.action === 'destroy' || r.action === 'replace').length

  const riskLevel = resources.length === 0 ? 'SAFE' : computeRiskLevel(resources)

  return { toAdd, toChange, toDestroy, resources, riskLevel, noChanges: resources.length === 0, isJson: true }
}

export function parsePlan(text: string): PlanMetadata {
  const trimmed = text.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return parsePlanJson(trimmed)
    } catch {
      // fall through to text parsing
    }
  }
  return parsePlanText(trimmed)
}
