'use client'

import { createContext, useContext } from 'react'
import { labelsOf, type Labels } from '@/lib/labels'

const LabelsContext = createContext<Labels>(labelsOf({}))

/** Gives the pages inside the dashboard the business's own names */
export function LabelsProvider({ labels, children }: { labels: Labels; children: React.ReactNode }) {
  return <LabelsContext.Provider value={labels}>{children}</LabelsContext.Provider>
}

export function useLabels(): Labels {
  return useContext(LabelsContext)
}
