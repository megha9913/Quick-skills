import { ArrowLeftRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function PublicBrand({ compact = false }) {
  return (
    <Link to="/" className="flex items-center justify-center gap-3">
      <span className={`grid place-items-center rounded-md bg-primary text-white shadow-sm ${compact ? 'h-9 w-9' : 'h-10 w-10'}`}>
        <ArrowLeftRight size={compact ? 18 : 20} />
      </span>
      <span className="flex flex-col">
        <span className={`font-headline font-bold leading-none ${compact ? 'text-lg' : 'text-xl'}`}>QuickSkill</span>
        <span className="mt-1 text-xs text-on-surface-variant">Learn Together. Grow Together.</span>
      </span>
    </Link>
  )
}
