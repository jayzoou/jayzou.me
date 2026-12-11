const TOKENS = [
  { word: 'I', pos: '代词', cls: '名词类' },
  { word: 'carefully', pos: '副词', cls: '副词类' },
  { word: 'read', pos: '动词', cls: '动词类' },
  { word: 'three', pos: '数词', cls: '名词类' },
  { word: 'interesting', pos: '形容词', cls: '形容词类' },
  { word: 'books', pos: '名词', cls: '名词类' },
  { word: 'at', pos: '介词', cls: '副词类' },
  { word: 'home', pos: '名词', cls: '名词类' },
  { word: 'yesterday', pos: '副词', cls: '副词类' },
] as const

const CLASS_COLOR: Record<string, string> = {
  名词类: 'text-rose',
  动词类: 'text-emerald-400',
  形容词类: 'text-amber-400',
  副词类: 'text-sky-400',
}

export default function WordClasses() {
  return <div className="word-classes">
    {TOKENS.map(token => <div className="wc-token" key={token.word}>
      <span className={`wc-word ${CLASS_COLOR[token.cls]}`}>{token.word}</span>
      <span className="wc-pos">{token.pos}</span>
      <span className={`wc-cls ${CLASS_COLOR[token.cls]}`}>{token.cls}</span>
    </div>)}
  </div>
}