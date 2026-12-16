import { DatabaseSync } from 'node:sqlite'
import { period } from './budget.js'

const month = process.argv[2] ?? period(Date.now()).month
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Expected YYYY-MM')
const db = new DatabaseSync(process.env.AI_USAGE_DB?.trim() || '.ai-usage.sqlite', { readOnly: true, timeout: 1500 })
try {
  const rows = db.prepare(`
    SELECT date, endpoint, model, CASE pending WHEN 1 THEN 'reserved' ELSE 'settled' END AS status,
      count(*) AS calls, sum(input) AS input, sum(cached) AS cached, sum(output) AS output,
      sum(cost)/1000000.0 AS cny
    FROM calls WHERE date BETWEEN ? AND ?
    GROUP BY date, endpoint, model, pending ORDER BY date, endpoint, model, pending
  `).all(month + '-01', month + '-31')
  const totals = { settledCny: 0, reservedCny: 0, settledTokens: 0, reservedTokens: 0 }
  for (const row of rows) {
    const group = row.status === 'reserved' ? 'reserved' : 'settled'
    totals[`${group}Cny`] = Number((totals[`${group}Cny`] + Number(row.cny)).toFixed(6))
    totals[`${group}Tokens`] += Number(row.input) + Number(row.output)
  }
  console.log(JSON.stringify({ month, ...totals, rows }, null, 2))
} finally { db.close() }
