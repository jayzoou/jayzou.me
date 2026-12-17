import 'server-only';
import type { UIMessage } from 'ai';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { messages, sessions } from '@/lib/db-schema';

export class StaleSessionError extends Error {}

export function listSessions(ownerId: string) {
  return db().select().from(sessions)
    .where(eq(sessions.ownerId, ownerId))
    .orderBy(desc(sessions.updatedAt), asc(sessions.id));
}

export async function ensureFirstSession(ownerId: string) {
  await db().transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ownerId})::bigint)`);
    const [existing] = await tx.select({ id: sessions.id }).from(sessions)
      .where(eq(sessions.ownerId, ownerId)).limit(1);
    if (!existing) await tx.insert(sessions).values({ ownerId });
  });
}

export async function createSession(ownerId: string) {
  const [session] = await db().insert(sessions).values({ ownerId })
    .returning({ id: sessions.id });
  return session.id;
}

export async function removeSession(ownerId: string, id: string) {
  await db().delete(sessions).where(and(eq(sessions.id, id), eq(sessions.ownerId, ownerId)));
}

export async function loadSession(ownerId: string, id: string) {
  const rows = await db()
    .select({
      session: { id: sessions.id, revision: sessions.revision, title: sessions.title },
      message: { id: messages.id, role: messages.role, parts: messages.parts, metadata: messages.metadata },
    })
    .from(sessions)
    .leftJoin(messages, eq(messages.sessionId, sessions.id))
    .where(and(eq(sessions.id, id), eq(sessions.ownerId, ownerId)))
    .orderBy(asc(messages.position));
  if (!rows.length) return null;

  const history: UIMessage[] = rows.flatMap(row => row.message ? [row.message] : []);
  return { ...rows[0].session, messages: history };
}

export async function commitHistory(
  ownerId: string,
  session: { id: string; revision: number; title: string },
  history: UIMessage[],
) {
  const firstText = history[0]?.parts.find(part => part.type === 'text');
  const firstTitle = firstText?.text.trim().replace(/\s+/g, ' ').slice(0, 28);
  const title = session.revision === 0 && firstTitle ? firstTitle : session.title;
  return db().transaction(async tx => {
    const [updated] = await tx.update(sessions)
      .set({ revision: session.revision + 1, title, updatedAt: new Date() })
      .where(and(
        eq(sessions.id, session.id),
        eq(sessions.ownerId, ownerId),
        eq(sessions.revision, session.revision),
      ))
      .returning({ revision: sessions.revision });
    if (!updated) throw new StaleSessionError('Chat changed before saving.');

    await tx.delete(messages).where(eq(messages.sessionId, session.id));
    await tx.insert(messages).values(history.map((message, position) => {
      if (message.role === 'system') throw new Error('Unexpected stored role.');
      return { sessionId: session.id, id: message.id, position, role: message.role, parts: message.parts, metadata: message.metadata ?? null };
    }));
    return updated.revision;
  });
}