import 'server-only';
import { z } from 'zod';
import { readLimitedJson } from '@/lib/read-limited-json';
import { sessionIdSchema } from '@/lib/session-contract';

const chatInputSchema = z.strictObject({
  sessionId: sessionIdSchema,
  revision: z.number().int().min(0),
  trigger: z.enum(['submit-message', 'regenerate-message']),
  user: z.strictObject({
    id: z.string().min(1).max(128),
    text: z.string().trim().min(1).max(2000),
  }),
  thinking: z.boolean().optional().default(false),
  useQuestionBank: z.boolean().optional().default(false),
});

export async function readChatInput(request: Request) {
  const body = await readLimitedJson(request, 16 * 1024);
  if (!body.ok) return body;
  const parsed = chatInputSchema.safeParse(body.value);
  if (!parsed.success) return { ok: false as const, status: 400, error: 'invalid_chat_input' };
  if (parsed.data.thinking && parsed.data.useQuestionBank) {
    return { ok: false as const, status: 400, error: 'incompatible_modes' };
  }
  return { ok: true as const, input: parsed.data };
}