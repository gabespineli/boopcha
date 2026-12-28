import { Overview } from '@/features/dashboard/overview'
import { PageFrame } from '@/features/dashboard/page-frame'

export default function Page() {
  return <PageFrame width="wide" className="dashboard-stack"><Overview /></PageFrame>
}
