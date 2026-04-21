export default function HeroSection() {
  return (
    <div className="text-center py-12">
      <div className="flex items-center justify-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-[#7B42BC] flex items-center justify-center text-white font-bold text-lg">T</div>
        <h1 className="text-4xl font-bold text-white">Terraform Plan Explainer</h1>
      </div>
      <p className="text-xl text-gray-400 max-w-2xl mx-auto">
        Paste your <code className="text-[#9B62DC] bg-gray-800 px-1 rounded">terraform plan</code> output and get instant AI analysis with risk assessment
      </p>
    </div>
  )
}
