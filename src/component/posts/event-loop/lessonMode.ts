import { createContext } from 'react'

export const lessonMode = createContext<'interactive' | 'read'>('interactive')
