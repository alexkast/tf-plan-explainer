import type { ResourceChange } from '@/lib/types'
import ResourceCard from './resource-card'

export default function ResourceList({ resources }: { resources: ResourceChange[] }) {
  if (resources.length === 0) return null
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-400 mb-2">Resources ({resources.length})</h3>
      <div className="space-y-1.5">
        {resources.map((r) => <ResourceCard key={r.address} resource={r} />)}
      </div>
    </div>
  )
}
