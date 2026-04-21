import type { RiskLevel } from '@/lib/types'

const config = {
  CRITICAL: { bg: 'bg-red-900/30 border-red-700', text: 'text-red-400', label: '🚨 CRITICAL RISK' },
  WARNING: { bg: 'bg-amber-900/30 border-amber-700', text: 'text-amber-400', label: '⚠️ WARNING' },
  LOW: { bg: 'bg-blue-900/30 border-blue-700', text: 'text-blue-400', label: 'ℹ️ LOW RISK' },
  SAFE: { bg: 'bg-green-900/30 border-green-700', text: 'text-green-400', label: '✅ SAFE' },
  UNKNOWN: { bg: 'bg-gray-800 border-gray-700', text: 'text-gray-400', label: '❓ UNKNOWN' },
}

export default function RiskAlert({ riskLevel }: { riskLevel: RiskLevel }) {
  const c = config[riskLevel] || config.UNKNOWN
  return (
    <div className={`border rounded-lg px-4 py-3 ${c.bg}`}>
      <span className={`font-bold text-lg ${c.text}`}>{c.label}</span>
    </div>
  )
}
