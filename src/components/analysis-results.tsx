'use client'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface AnalysisResultsProps {
  markdown: string
  isStreaming: boolean
  error: string | null
}

export default function AnalysisResults({ markdown, isStreaming, error }: AnalysisResultsProps) {
  if (error) {
    return (
      <div className="bg-red-900/20 border border-red-800 rounded-lg p-4">
        <p className="text-red-400 font-semibold">Error</p>
        <p className="text-red-300 text-sm mt-1">{error}</p>
      </div>
    )
  }

  if (!markdown && isStreaming) {
    return (
      <div className="space-y-2 animate-pulse">
        <div className="h-4 bg-gray-800 rounded w-3/4"></div>
        <div className="h-4 bg-gray-800 rounded w-1/2"></div>
        <div className="h-4 bg-gray-800 rounded w-5/6"></div>
      </div>
    )
  }

  if (!markdown) return null

  return (
    <div className="prose prose-invert prose-sm max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code: ({ children, ...props }) => (
            <code className="bg-gray-800 px-1 py-0.5 rounded text-xs text-gray-300" {...props}>
              {children}
            </code>
          ),
          table: ({ children }) => (
            <table className="w-full text-sm border-collapse">{children}</table>
          ),
          th: ({ children }) => (
            <th className="border border-gray-700 px-3 py-2 text-left text-gray-300 bg-gray-800">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border border-gray-700 px-3 py-2 text-gray-400">{children}</td>
          ),
        }}
      >
        {markdown}
      </ReactMarkdown>
      {isStreaming && <span className="inline-block w-2 h-4 bg-[#7B42BC] animate-pulse ml-1 align-middle" />}
    </div>
  )
}
