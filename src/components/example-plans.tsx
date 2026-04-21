'use client'
import { EXAMPLE_PLANS } from '@/data/example-plans'

interface ExamplePlansProps {
  onSelect: (text: string) => void
  disabled: boolean
}

const riskColors: Record<string, string> = {
  SAFE: 'border-green-700 hover:border-green-500 text-green-400',
  WARNING: 'border-amber-700 hover:border-amber-500 text-amber-400',
  CRITICAL: 'border-red-700 hover:border-red-500 text-red-400',
}

export default function ExamplePlans({ onSelect, disabled }: ExamplePlansProps) {
  return (
    <div>
      <p className="text-sm text-gray-500 mb-2">Try an example:</p>
      <div className="flex flex-wrap gap-2">
        {EXAMPLE_PLANS.map((plan) => (
          <button
            key={plan.id}
            onClick={() => onSelect(plan.planText)}
            disabled={disabled}
            className={`px-3 py-1.5 rounded-lg border bg-gray-900 text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${riskColors[plan.riskLevel] || 'border-gray-700 text-gray-400'}`}
          >
            {plan.label}
          </button>
        ))}
      </div>
    </div>
  )
}
