import { computed, createApp, defineComponent, h, nextTick, onMounted, onUnmounted, onUpdated, ref } from 'vue'

const menu = [
  { name: '阿橘汽水', price: 12, note: '少冰' },
  { name: '茉莉茶', price: 15, note: '半糖' },
  { name: '拿铁', price: 18, note: '不加糖' },
]
const button = (text: string, onClick: () => void, attrs: Record<string, unknown> = {}) =>
  h('button', { onClick, ...attrs }, text)
const note = (text: string) => h('div', { class: 'vl-note', 'aria-live': 'polite' }, text)

const Keys = defineComponent({
  setup() {
    const mode = ref(0)
    const moved = ref(false)
    const notes = menu.map(item => item.note)
    const Row = defineComponent({
      props: { id: { type: Number, required: true } },
      setup(props) {
        // The draft belongs to this instance. A new strategy replays the same drafts.
        const original = props.id
        const draft = ref(notes[original])
        return () => h('label', { class: 'vl-line', 'data-stale': original !== props.id }, [
          h('b', menu[props.id].name),
          h('input', {
            value: draft.value, 'aria-label': menu[props.id].name + '备注', maxLength: 16,
            onInput: (e: Event) => { notes[original] = draft.value = (e.target as HTMLInputElement).value },
          }),
          h('small', original === props.id ? '对应' : '错位'),
        ])
      },
    })
    // Mount in the original order first, then apply the same move under the new strategy.
    async function replay(i: number) {
      if (mode.value === i) return
      const again = moved.value
      moved.value = false
      mode.value = i
      await nextTick()
      moved.value = again
    }
    return () => h('div', [
      h('div', { class: 'vl-tabs' }, ['无 key', '用下标', '用商品 ID'].map((text, i) =>
        button(text, () => replay(i), { 'aria-pressed': mode.value === i }))),
      h('div', { key: mode.value }, (moved.value ? [2, 0, 1] : [0, 1, 2]).map((id, index) =>
        h(Row, { id, key: [undefined, index, id][mode.value] }))),
      button(moved.value ? '恢复顺序' : '把拿铁移到最前', () => { moved.value = !moved.value }),
      note(!moved.value ? '每一行都自己记着备注。可以先改一条，再移动商品。' :
        mode.value === 2 ? '拿铁带着自己的输入框一起移动。商品 ID 没变，Vue 认出了同一行。' :
          (mode.value ? '第一行的下标仍是 0。' : '三行类型相同，Vue 就地复用。') + '第一行换成拿铁，备注却还属于汽水。'),
    ])
  },
})

const Batch = defineComponent({
  setup() {
    const n = ref(1)
    let updates = 0
    const amount = ref<HTMLElement>()
    // Only this child reads n during render. Scrubbing the log cannot affect its counter.
    const Counter = defineComponent({
      setup() {
        onUpdated(() => { updates++ })
        return () => h('b', { ref: amount }, String(n.value))
      },
    })
    const samples = ref<{ label: string; state: number; dom: string; updates: number }[]>([])
    const index = ref(0)
    async function run() {
      updates = 0
      const capture = (label: string) => ({ label, state: n.value, dom: amount.value!.textContent!, updates })
      const log = [capture('写入前')]
      for (let i = 1; i <= 3; i++) {
        n.value++
        log.push(capture('第 ' + i + ' 次写入'))
      }
      await nextTick()
      if (!amount.value) return
      samples.value = [...log, capture('nextTick 后')]
      index.value = log.length
    }
    return () => {
      const sample = samples.value[index.value]
      return h('div', [
        h('div', { class: 'vl-row' }, [h('span', ['实际数量　', h(Counter), ' 罐']), button('同步连加 3 次', run, { class: 'vl-primary' })]),
        sample && h('div', { class: 'vl-stats' },
          [['数据', sample.state], ['DOM 文字', sample.dom], ['组件更新', sample.updates + ' 次']].map(([key, value]) =>
            h('div', [h('small', key), String(value)]))),
        sample && h('label', { class: 'vl-slider' }, [sample.label,
          h('input', { type: 'range', 'aria-label': '回看写入记录', value: index.value, min: 0, max: samples.value.length - 1,
            onInput: (e: Event) => { index.value = (e.target as HTMLInputElement).valueAsNumber } })]),
        note(!sample ? '猜一下，数字写三次，组件会更新几次？' :
          index.value === 4 ? '这是刚刚实测的结果。把滑块往左拉，看每次写完马上读到的 DOM。' :
            index.value ? '数据已经变成 ' + sample.state + '，此刻读到的 DOM 还是 ' + sample.dom + '。更新任务还在排队。' : '这一轮还没开始，数据和 DOM 一致。'),
      ])
    }
  },
})

const Cart = defineComponent({
  setup() {
    const counts = ref([1, 1, 0])
    const total = computed(() => counts.value.reduce((sum, n, id) => sum + n * menu[id].price, 0))
    const borders = ref(false)
    const log = ref('试着加一罐汽水，或让拿铁进出购物车。')
    const Item = defineComponent({
      props: { id: { type: Number, required: true }, quantity: { type: Number, required: true } },
      emits: ['add'],
      setup(props, { emit }) {
        const item = menu[props.id]
        onMounted(() => { if (props.id === 2) log.value = 'mounted · 拿铁刚加入，创建了一个新的商品行。' })
        onUpdated(() => { log.value = 'updated · ' + item.name + ' 发出 add，购物车把新数量 ' + props.quantity + ' 作为 prop 传回来了。' })
        onUnmounted(() => { if (props.id === 2) log.value = 'unmounted · 拿铁离开，商品行卸载。' })
        return () => h('div', { class: 'vl-line' }, [
          h('span', [h('b', item.name), h('small', '¥' + item.price + ' × ' + props.quantity)]),
          h('span', '¥' + item.price * props.quantity),
          button('＋', () => emit('add'), { 'aria-label': item.name + '加一' }),
        ])
      },
    })
    return () => h('div', [
      h('div', { class: 'vl-row' }, [h('b', '阿橘的小店'), button('组件边界', () => { borders.value = !borders.value }, { 'aria-pressed': borders.value })]),
      h('div', { class: 'vl-cart', 'data-borders': borders.value }, [
        borders.value && h('small', 'Cart　↓ props 数量　↑ emit 加一'),
        ...counts.value.map((quantity, id) => quantity ? h(Item, { id, quantity, key: id, onAdd: () => { counts.value[id]++ } }) : null),
        h('div', { class: 'vl-row' }, [
          button(counts.value[2] ? '移除拿铁' : '加入拿铁', () => { counts.value[2] = counts.value[2] ? 0 : 1 }),
          h('b', '合计 ¥' + total.value),
        ]),
      ]),
      note(log.value),
    ])
  },
})

const experiments = { Keys, Batch, Cart }
export function mount(host: HTMLElement, name: keyof typeof experiments) {
  const app = createApp(experiments[name])
  app.mount(host)
  return () => app.unmount()
}
