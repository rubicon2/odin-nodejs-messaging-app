import {
  chains as searchChains,
  fields as searchFields,
} from '@repo/schemas/search';
import { refinements } from './id.mjs';

// These fields and chains extend the @repo/schemas with server side checks.

const messageCursor = searchFields.cursor
  .optional()
  .refine(async (messageId) => {
    // Cursor is optional, so if undefined, ok, just skip db check.
    if (messageId === undefined) return true;
    const isCursorIdValid = await refinements.messageId(messageId);
    return isCursorIdValid;
  }, 'Message does not exist');

const userCursor = searchFields.cursor.optional().refine(async (userId) => {
  if (userId === undefined) return true;
  const isUserIdValid = await refinements.userId(userId);
  return isUserIdValid;
}, 'User does not exist');

const searchMessageParams = () =>
  searchChains.searchParams.extend({
    cursor: messageCursor,
  });

const searchUserParams = () =>
  searchChains.searchUserParams.extend({
    cursor: userCursor,
  });

export const fields = {
  messageCursor,
  userCursor,
};

export const chains = {
  searchMessageParams,
  searchUserParams,
};
