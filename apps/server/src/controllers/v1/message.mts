import * as createResponseBody from '@repo/response-json';
import type { RequestHandler } from 'express';
import { client as db } from '../../db/client.mjs';
import { messageResourceArgs } from '../../db/messageResource.mjs';
import type { UserResource } from '../../db/userResource.mjs';
import { sendFailValidationResponse } from '../../ext/sendFailValidationResponse.mjs';
import { chains } from '../../schemas/serverMessage.mjs';

export const post: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user as UserResource;
    if (!user) throw new Error('No user in req.user');

    const chatId = req.params.chatId as string;

    const parseResult = await chains.post().safeParseAsync(req.body);
    if (!parseResult.success) {
      return sendFailValidationResponse(req, res, parseResult.error);
    }

    const parseData = parseResult.data;

    const message = await db.message.create({
      ...messageResourceArgs,
      data: {
        chat: {
          connect: {
            id: chatId,
          },
        },
        inReplyTo:
          parseData.inReplyToMessageId !== undefined
            ? { connect: { id: parseData.inReplyToMessageId } }
            : undefined,
        sentBy: {
          connect: {
            id: user.id,
          },
        },
        textContent: parseData.textContent,
      },
    });

    return res.json(
      createResponseBody.successSingle(message, 'Message successfully created'),
    );
  } catch (error) {
    return next(error);
  }
};
