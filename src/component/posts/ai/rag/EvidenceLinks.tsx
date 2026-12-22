import { useEffect, useState } from 'react'

export default function EvidenceLinks({path='/courses/retrieval-decisions/compare/',children='去学习站，给这三份回答重新判一次'}: {path?: string; children?: string} = {}) {
  const [origin,setOrigin] = useState('')
  useEffect(()=>{
    const configured = import.meta.env.VITE_LEARN_ORIGIN
    if (configured && /^https:\/\/[\w.-]+(:\d+)?\/?$/.test(configured)) setOrigin(new URL(configured).origin)
    else if (['localhost','127.0.0.1'].includes(location.hostname)) setOrigin('http://127.0.0.1:5190')
  },[])
  return origin ? <p data-knowledge-exclude=""><a href={origin+path}>{children}</a></p> : null
}
