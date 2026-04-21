import type { ResourceChange } from '@/lib/types'

const actionConfig = {
  create: { label: 'CREATE', color: 'bg-green-800 text-green-300' },
  update: { label: 'UPDATE', color: 'bg-blue-800 text-blue-300' },
  destroy: { label: 'DESTROY', color: 'bg-red-800 text-red-300' },
  replace: { label: 'REPLACE', color: 'bg-orange-800 text-orange-300' },
  'no-op': { label: 'NO-OP', color: 'bg-gray-700 text-gray-400' },
}

export default function ResourceCard({ resource }: { resource: ResourceChange }) {
  const ac = actionConfig[resource.action] || actionConfig['no-op']
  return (
    <div className="flex items-center gap-3 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
      <span className={`text-xs font-bold px-2 py-0.5 rounded ${ac.color}`}>{ac.label}</span>
      <code className="text-sm text-gray-300">{resource.address}</code>
    </div>
  )
}
