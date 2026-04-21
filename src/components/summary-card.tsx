import type { PlanMetadata } from '@/lib/types'

export default function SummaryCard({ metadata }: { metadata: PlanMetadata }) {
  if (metadata.noChanges) {
    return (
      <div className="bg-green-900/20 border border-green-800 rounded-lg p-4 text-center">
        <p className="text-green-400 font-semibold">No changes. Infrastructure is up-to-date.</p>
      </div>
    )
  }
  return (
    <div className="grid grid-cols-3 gap-3">
      <div className="bg-green-900/20 border border-green-800 rounded-lg p-4 text-center">
        <div className="text-3xl font-bold text-green-400">{metadata.toAdd}</div>
        <div className="text-sm text-gray-400 mt-1">to create</div>
      </div>
      <div className="bg-yellow-900/20 border border-yellow-800 rounded-lg p-4 text-center">
        <div className="text-3xl font-bold text-yellow-400">{metadata.toChange}</div>
        <div className="text-sm text-gray-400 mt-1">to change</div>
      </div>
      <div className="bg-red-900/20 border border-red-800 rounded-lg p-4 text-center">
        <div className="text-3xl font-bold text-red-400">{metadata.toDestroy}</div>
        <div className="text-sm text-gray-400 mt-1">to destroy</div>
      </div>
    </div>
  )
}
