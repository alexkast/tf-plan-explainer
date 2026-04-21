export type RiskLevel = 'CRITICAL' | 'WARNING' | 'LOW' | 'SAFE' | 'UNKNOWN'

export interface ResourceChange {
  address: string
  type: string
  name: string
  action: 'create' | 'update' | 'destroy' | 'replace' | 'no-op'
}

export interface PlanMetadata {
  toAdd: number
  toChange: number
  toDestroy: number
  resources: ResourceChange[]
  riskLevel: RiskLevel
  noChanges: boolean
  isJson: boolean
}

export type AnalysisState = 'idle' | 'loading' | 'streaming' | 'done' | 'error'
