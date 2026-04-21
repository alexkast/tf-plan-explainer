import HeroSection from '@/components/hero-section'
import PlanAnalyzer from '@/components/plan-analyzer'

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-950">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <HeroSection />
        <PlanAnalyzer />
      </div>
    </main>
  )
}
