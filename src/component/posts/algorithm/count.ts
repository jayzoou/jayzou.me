const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
export const count = (value: number) => numbers.format(value)
