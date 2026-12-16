import { lazy, type ComponentType } from 'react'
import type { FeatureId } from '../../../shared/explore/features'
import type { Experiment, Values } from '../../lib/explore/experiment'

export interface ViewProps {
  experiment: Experiment
  values: Values
  compare: boolean
  spot: { x: number; y: number }
  setSpot: (spot: { x: number; y: number }) => void
}

export const adapters = {
  'interactive-cat': { view: lazy(() => import('./CatExperiment')), source: () => import('../../lib/catMotion.ts?raw') },
  'skill-connections': { view: lazy(() => import('./CurveExperiment')), source: () => import('../../lib/skillCurve.ts?raw') },
} satisfies Record<FeatureId, { view: ComponentType<ViewProps>; source: () => Promise<{ default: string }> }>
