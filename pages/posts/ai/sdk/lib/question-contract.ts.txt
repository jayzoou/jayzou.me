import { z } from 'zod';

const topicSchema = z.enum(['react', 'performance', 'engineering']);
const difficultySchema = z.enum(['easy', 'medium', 'hard']);
const countSchema = z.number().int().min(1).max(5);

export const questionQuerySchema = z.strictObject({
  topic: topicSchema.describe('题目主题：React 用 react，性能用 performance，工程化用 engineering'),
  difficulty: difficultySchema.describe('难度：简单 easy，中等 medium，困难 hard'),
  count: countSchema.describe('希望返回的题数，1 到 5 的整数'),
});

export const questionSchema = z.object({
  id: z.string().min(1),
  topic: topicSchema,
  difficulty: difficultySchema,
  title: z.string().min(1),
});

export const questionResultSchema = z.object({
  topic: topicSchema,
  difficulty: difficultySchema,
  requested: countSchema,
  questions: z.array(questionSchema).max(5),
});