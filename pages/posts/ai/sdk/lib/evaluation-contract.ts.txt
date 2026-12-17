import { z } from 'zod';

const levelSchema = z.enum(['missing', 'partial', 'clear']);
const feedbackItem = z.string().trim().min(1).max(160);
const feedbackFields = {
  strengths: z.array(feedbackItem).max(4).describe('作答中确实讲清楚的要点，可为空'),
  gaps: z.array(feedbackItem).max(4).describe('作答遗漏或说错的要点，可为空'),
  followUp: z.string().trim().min(1).max(200).describe('一道具体的追问'),
};

export const evaluationRequestSchema = z.strictObject({
  questionId: z.string().trim().min(1).max(64),
  answer: z.string().trim().min(1).max(2000),
  followUp: z.strictObject({
    initialAnswer: z.string().trim().min(1).max(2000),
    question: z.string().trim().min(1).max(200),
  }).optional(),
});

export const graderOutputSchema = z.strictObject({
  criteria: z.strictObject({
    concept: levelSchema,
    mechanism: levelSchema,
    impact: levelSchema,
    tradeoff: levelSchema,
  }),
  ...feedbackFields,
});

export const evaluationResponseSchema = z.object({
  evaluation: z.strictObject({
    score: z.number().int().min(0).max(100),
    ...feedbackFields,
  }),
});

export type Evaluation = z.infer<typeof evaluationResponseSchema>['evaluation'];