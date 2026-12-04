import ArticleTable from '../../../ArticleTable'

const columns = ['状态/时间', '过去', '现在', '将来', '过去将来']
const rows = [
  ['简单(一般)', 'did', 'do/does', 'will do', 'would do'],
  ['进行', 'was/were doing', 'am/is/are doing', 'will be doing', 'would be doing'],
  ['完成', 'had done', 'have/has done', 'will have done', 'would have done'],
  ['完成进行', 'had been doing', 'have/gas been doing', 'will have been doing', 'would have been doing'],
]

const TensesTable = () => <ArticleTable className="tenses-table">
  <thead><tr>{columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
  <tbody>{rows.map(([label, ...cells]) => <tr key={label}>
    <th scope="row">{label}</th>
    {cells.map(cell => <td key={cell}>{cell}</td>)}
  </tr>)}</tbody>
</ArticleTable>

export default TensesTable
