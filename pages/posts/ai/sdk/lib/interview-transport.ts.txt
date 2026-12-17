import { DefaultChatTransport } from 'ai';

export const interviewTransport = new DefaultChatTransport({
  api: '/api/chat',
  prepareSendMessagesRequest({ id, messages, trigger, body }) {
    const user = messages.at(-1);
    if (user?.role !== 'user') throw new Error('Missing the current user message.');
    const text = user.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n');
    return {
      body: {
        ...body,
        sessionId: id,
        trigger,
        user: { id: user.id, text },
      },
    };
  },
});