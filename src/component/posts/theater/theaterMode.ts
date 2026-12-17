import { createContext } from 'react'

export type TheaterMode = 'interactive' | 'read'
export const theaterMode = createContext<TheaterMode>('interactive')
