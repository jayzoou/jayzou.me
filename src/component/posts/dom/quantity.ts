import { createApp, h, ref } from 'vue'

// Vue owns only the live product row. The observer reads it like any other DOM.
export function mountQuantity(host: HTMLElement, initial: number) {
  const count = ref(initial)
  const app = createApp({
    setup() {
      return () => h('div', { class: 'dt-row' }, [
        h('span', ['阿橘汽水 × ', h('b', String(count.value))]),
        h('button', {
          type: 'button',
          onClick: () => { count.value = count.value < 99 ? count.value + 1 : 4 },
          'aria-label': count.value === 99 ? '回到 4 罐' : '再加一罐',
        }, count.value === 99 ? '回到 4 罐' : '再加一罐'),
      ])
    },
  })
  app.mount(host)
  return () => app.unmount()
}
