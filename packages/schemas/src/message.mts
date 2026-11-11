import * as z from 'zod';
import * as errors from './errors.mjs';

const textContentLength = { min: 1, max: 1000 };

const textContentLengthErrorMsg = errors.lengthErrorMsg(
  textContentLength.min,
  textContentLength.max,
);

const textContent = z
  .string(errors.requiredErrorMsg())
  .min(textContentLength.min, textContentLengthErrorMsg)
  .max(textContentLength.max, textContentLengthErrorMsg);

const inReplyToMessageId = z.string().optional();

/**
 * The route on the server will be something
 * like /v1/chat/:chatId/message, so we can
 * get the chat id from that, and the user
 * id will be sourced from req.user. So all
 * we need to get from the request body is
 * the text content and whether it is a
 * reply to a message.
 */
const post = z.object(
  {
    textContent,
    inReplyToMessageId,
  },
  errors.notObjectMsg(),
);

type PostData = z.infer<typeof post>;

export const fields = {
  textContent,
  inReplyToMessageId,
};

export const chains = {
  post,
};

export type { PostData };
