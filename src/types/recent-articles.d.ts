declare module 'virtual:recent-articles' {
  const changes: readonly { path: string; at: number; added: boolean }[]
  export default changes
}
