import { env, pipeline, AutoTokenizer, AutoModelForSequenceClassification } from '@huggingface/transformers'

env.cacheDir = 'node_modules/.cache/rag-lab/models'
env.allowLocalModels = false

export const EMBED_MODEL = 'Xenova/bge-small-zh-v1.5'
export const RERANK_MODEL = 'Xenova/bge-reranker-base'

export async function loadEmbedder() {
  return pipeline('feature-extraction', EMBED_MODEL, { dtype: 'q8' })
}

export function embedText(extractor, text) {
  return extractor(text, { pooling: 'cls', normalize: true }).then(output => Array.from(output.data))
}

export async function loadReranker() {
  const tokenizer = await AutoTokenizer.from_pretrained(RERANK_MODEL)
  const model = await AutoModelForSequenceClassification.from_pretrained(RERANK_MODEL, { dtype: 'q8' })
  return async (query, text) => {
    const inputs = tokenizer(query, { text_pair: text, truncation: true, max_length: 512 })
    const { logits } = await model(inputs)
    return logits.data[0]
  }
}