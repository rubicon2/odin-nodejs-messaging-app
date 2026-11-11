import {
  chains as coreChains,
  fields as coreFields,
} from '@repo/schemas/message';
import { refinements } from './id.mjs';

// These fields and chains extend the @repo/schemas with server side checks.

const inReplyToMessageId = coreFields.inReplyToMessageId.refine(
  async (messageId) => {
    // If not replying to a particular message, skip db check.
    if (messageId === undefined) return true;
    const isMessageIdValid = await refinements.messageId(messageId);
    return isMessageIdValid;
  },
  'Message does not exist',
);

const post = () =>
  coreChains.post.extend({
    inReplyToMessageId,
  });

export const fields = {
  inReplyToMessageId,
};

export const chains = {
  post,
};
