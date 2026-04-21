'use client'
import { useRef, useCallback } from 'react'

interface PlanInputProps {
  value: string
  onChange: (value: string) => void
  onAnalyze: () => void
  isLoading: boolean
}

export default function PlanInput({ value, onChange, onAnalyze, isLoading }: PlanInputProps) {
  const fileRef = useRef<HTMLInputElement>(null)

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      if (!isLoading && value.trim()) onAnalyze()
    }
  }, [isLoading, value, onAnalyze])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => onChange(ev.target?.result as string)
    reader.readAsText(file)
  }

  return (
    <div className="space-y-3">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Paste your terraform plan output here... (or click an example below)"
        className="w-full h-48 bg-gray-900 text-gray-100 font-mono text-sm p-4 rounded-lg border border-gray-700 focus:border-[#7B42BC] focus:outline-none resize-y placeholder-gray-600"
        disabled={isLoading}
      />
      <div className="flex gap-3">
        <button
          onClick={onAnalyze}
          disabled={isLoading || !value.trim()}
          className="flex-1 bg-[#7B42BC] hover:bg-[#5C2D8E] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-6 rounded-lg transition-colors"
        >
          {isLoading ? 'Analyzing...' : 'Analyze Plan'}
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={isLoading}
          className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-300 rounded-lg border border-gray-700 transition-colors text-sm"
        >
          Upload File
        </button>
        <input ref={fileRef} type="file" accept=".txt,.json" onChange={handleFileChange} className="hidden" />
      </div>
      <p className="text-xs text-gray-600">Tip: Press Cmd+Enter to analyze. Supports raw CLI output or <code className="bg-gray-800 px-1 rounded">terraform plan -json</code></p>
    </div>
  )
}
