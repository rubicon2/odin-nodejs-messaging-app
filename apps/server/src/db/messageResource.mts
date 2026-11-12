import type { Prisma } from '@repo/db/prisma/client';
import type { MessageDefaultArgs } from '@repo/db/prisma/models';
import { basicUserResourceArgs } from './userResource.mjs';

/**
 * For use as reply, etc. so we just need
 * the info to show some of the message,
 * when/who sent it, and a way to zoom to
 * that message.
 */
export const basicMessageResourceArgs = {
  select: {
    id: true,
    createdAt: true,
    sentBy: {
      select: {
        displayName: true,
      },
    },
    textContent: true,
  },
} satisfies MessageDefaultArgs;

export type BasicMessageResource = Prisma.MessageGetPayload<
  typeof basicMessageResourceArgs
>;

export const messageResourceArgs = {
  include: {
    inReplyTo: basicMessageResourceArgs,
    sentBy: basicUserResourceArgs,
  },
  omit: {
    // Need chatId in url to get messages in the first
    // place, so don't bother including on results.
    chatId: true,
  },
} satisfies MessageDefaultArgs;

export type MessageResource = Prisma.MessageGetPayload<
  typeof messageResourceArgs
>;
