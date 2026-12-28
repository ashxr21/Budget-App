import { Bus, Clapperboard, GraduationCap, HeartPulse, Package, Utensils } from 'lucide-react'

export const ICONS = {
  food: Utensils,
  school: GraduationCap,
  fun: Clapperboard,
  transport: Bus,
  health: HeartPulse,
  misc: Package,
}

// Full class names so Tailwind can detect them.
export const COLORS = {
  teal: { chip: 'bg-teal-50 text-teal-700', bar: 'bg-teal-600', dot: 'bg-teal-600' },
  sky: { chip: 'bg-sky-50 text-sky-700', bar: 'bg-sky-500', dot: 'bg-sky-500' },
  violet: { chip: 'bg-violet-50 text-violet-700', bar: 'bg-violet-500', dot: 'bg-violet-500' },
  amber: { chip: 'bg-amber-50 text-amber-700', bar: 'bg-amber-500', dot: 'bg-amber-500' },
  rose: { chip: 'bg-rose-50 text-rose-700', bar: 'bg-rose-500', dot: 'bg-rose-500' },
  slate: { chip: 'bg-slate-100 text-slate-700', bar: 'bg-slate-500', dot: 'bg-slate-500' },
}