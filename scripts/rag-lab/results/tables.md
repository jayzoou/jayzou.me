# RAG lab 结果（本地 ONNX，单次运行）

语料版本 e3a5432f2896c71957ee；embedding Xenova/bge-small-zh-v1.5（cls, q8）；rerank Xenova/bge-reranker-base；overlap 64；RRF c=60。

## 表 A：chunk 配置（检索固定为纯向量）

| 配置 | 块数 | Hit@5 命中 | Hit@5 | MRR@5 | 检索 p50/p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| struct-vector | 710 | 6/16 | 0.375 | 0.2708 | 0/0 |
| c256-vector | 773 | 8/16 | 0.5 | 0.3958 | 0/0 |
| c512-vector | 390 | 9/16 | 0.5625 | 0.3823 | 0/0 |
| c1024-vector | 201 | 7/16 | 0.4375 | 0.2813 | 0/0 |

## 表 B：检索策略（chunk 固定 512）

| 配置 | 块数 | Hit@5 命中 | Hit@5 | MRR@5 | 检索 p50/p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| c512-vector | 390 | 9/16 | 0.5625 | 0.3823 | 0/0 |
| c512-hybrid | 390 | 12/16 | 0.75 | 0.5677 | 0/0 |
| c512-hybrid-rerank | 390 | 16/16 | 1 | 0.776 | 906/1071 |

站内规则 baseline：Hit@5 1/16，MRR@5 0.0625。
重排调用 p50/p95：906/1071 ms（20 次，含 20 对/次）。

## 语料外题 top1 分数（分离度观察，非拒答判定）

- X01 Kotlin 协程怎么取消：vector 0.6123，hybrid 0.0325
- X02 pgvector 的 HNSW ef_search 参数怎么调：vector 0.6196，hybrid 0.0313
- X03 Rust 所有权和借用检查器是怎么回事：vector 0.5547，hybrid 0.0164
- X04 Redis 持久化 RDB 和 AOF 有什么区别：vector 0.5599，hybrid 0.0308
