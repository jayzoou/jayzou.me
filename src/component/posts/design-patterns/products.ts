export const vendors = ['旧接口', '新接口', '第三方接口'] as const
export const sources = {
  旧接口: { name: '阿橘马克杯', price: 29.9 },
  新接口: { title: '阿橘马克杯', priceInCents: 2990 },
  第三方接口: { label: '阿橘马克杯', amount: '29.90' },
}
export type Product = typeof sources[keyof typeof sources]

export function adapt(data: Product) {
  if ('priceInCents' in data) return { name: data.title, price: data.priceInCents / 100 }
  if ('amount' in data) return { name: data.label, price: Number(data.amount) }
  return data
}

export const money = (n: number) => '¥' + n.toFixed(2)
