'use client'
import { useState, useCallback } from 'react'
import type { AnalysisState, PlanMetadata } from '@/lib/types'
import PlanInput from './plan-input'
import ExamplePlans from './example-plans'
import SummaryCard from './summary-card'
import RiskAlert from './risk-alert'
import ResourceList from './resource-list'
import AnalysisResults from './analysis-results'

export default function PlanAnalyzer() {
  const [planText, setPlanText] = useState('')
  const [state, setState] = useState<AnalysisState>('idle')
  const [metadata, setMetadata] = useState<PlanMetadata | null>(null)
  const [markdown, setMarkdown] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleAnalyze = useCallback(async () => {
    if (!planText.trim()) return
    setState('loading')
    setMetadata(null)
    setMarkdown('')
    setError(null)

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planText }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Request failed' }))
        throw new Error(body.error || `HTTP ${res.status}`)
      }

      setState('streaming')
      const reader = res.body?.getReader()
      if (!reader) throw new Error('No response body')
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const event = JSON.parse(line.slice(6))
            if (event.type === 'metadata') setMetadata(event.data)
            else if (event.type === 'chunk') setMarkdown(prev => prev + event.data)
            else if (event.type === 'done') setState('done')
            else if (event.type === 'error') { setError(event.message); setState('error') }
          } catch { /* skip malformed SSE */ }
        }
      }
      setState((prev) => prev !== 'error' ? 'done' : 'error')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
      setState('error')
    }
  }, [planText])

  const isLoading = state === 'loading' || state === 'streaming'

  return (
    <div className="space-y-6">
      <PlanInput
        value={planText}
        onChange={setPlanText}
        onAnalyze={handleAnalyze}
        isLoading={isLoading}
      />
      <ExamplePlans onSelect={(text) => { setPlanText(text); setState('idle') }} disabled={isLoading} />

      {state === 'idle' && !planText && (
        <div className="text-center py-12 text-gray-600">
          <p className="text-lg">Paste a Terraform plan above or try an example to get started</p>
        </div>
      )}

      {metadata && (
        <div className="space-y-4">
          <RiskAlert riskLevel={metadata.riskLevel} />
          <SummaryCard metadata={metadata} />
          <ResourceList resources={metadata.resources} />
        </div>
      )}

      {(markdown || state === 'streaming' || error) && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h2 className="text-sm font-semibold text-gray-400 mb-4 uppercase tracking-wider">AI Analysis</h2>
          <AnalysisResults
            markdown={markdown}
            isStreaming={state === 'streaming'}
            error={error}
          />
        </div>
      )}
    </div>
  )
}
