type Department = {
  name: string
  direct: number
  children: Department[]
}
type Call = { name: string; total: number }
type Step = {
  stack: Call[]
  totals: Map<string, number>
  returned?: Call
}

export function countPeople(frontend: number) {
  const company: Department = {
    name: '公司', direct: 1, children: [
      { name: '技术部', direct: 1, children: [
        { name: '前端组', direct: frontend, children: [] },
        { name: '后端组', direct: 3, children: [] },
      ] },
      { name: '产品部', direct: 2, children: [] },
    ],
  }
  const nodes: { id: string; parent?: string; direct: number; depth: number }[] = []
  const steps: Step[] = []
  const stack: Call[] = []
  const totals = new Map<string, number>()

  function save(returned?: Call) {
    steps.push({ stack: stack.map(call => ({ ...call })), totals: new Map(totals), returned })
  }

  function count(dept: Department) {
    const parent = stack.at(-1)
    nodes.push({ id: dept.name, parent: parent?.name, direct: dept.direct, depth: stack.length })
    const call = { name: dept.name, total: dept.direct }
    stack.push(call)
    save()
    for (const child of dept.children) count(child)
    stack.pop()
    totals.set(call.name, call.total)
    if (parent) parent.total += call.total
    save(call)
  }

  count(company)
  return { steps, nodes }
}
