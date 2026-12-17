import 'server-only';
import { tool } from 'ai';
import { z } from 'zod';
import rawQuestions from '@/data/questions.json';
import { questionQuerySchema, questionSchema } from '@/lib/question-contract';

const questionBank = z.array(questionSchema).parse(rawQuestions);

export const questionTools = {
  getQuestions: tool({
    description: '按主题、难度和数量，从本地前端面试题库检索匹配题目。',
    inputSchema: questionQuerySchema,
    execute({ topic, difficulty, count }) {
      const questions = questionBank
        .filter(question => question.topic === topic && question.difficulty === difficulty)
        .slice(0, count);
      return { topic, difficulty, requested: count, questions };
    },
  }),
};