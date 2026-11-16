import type {
  MessageFindManyArgs,
  MessageOrderByWithRelationInput,
  MessageWhereInput,
} from '@repo/db/prisma/models';
import * as createResponseBody from '@repo/response-json';
import type { RequestHandler } from 'express';
import { client as db } from '../../db/client.mjs';
import { messageResourceArgs } from '../../db/messageResource.mjs';
import type { UserResource } from '../../db/userResource.mjs';
import { sendFailValidationResponse } from '../../ext/sendFailValidationResponse.mjs';
import { chains } from '../../schemas/serverMessage.mjs';
import { chains as searchChains } from '../../schemas/serverSearch.mjs';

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

export const getMany: RequestHandler = async (req, res, next) => {
  try {
    const chatId = req.params.chatId as string;

    const parseResult = await searchChains
      .searchMessageParams()
      .safeParseAsync(req.query ?? {});
    if (!parseResult.success) {
      return sendFailValidationResponse(req, res, parseResult.error);
    }
    const parsedData = parseResult.data;

    // Create where object so can re-use in findMany and total queries.
    let where: MessageWhereInput | undefined = {
      chatId,
    };

    if (parsedData.q) {
      where = {
        ...where,
        textContent: {
          contains: parsedData.q,
          mode: 'insensitive',
        },
      };
    }

    const orderBy: MessageOrderByWithRelationInput[] = [
      {
        // So we get the newest ones first in the results. We will
        // reverse this later so the newest are at the end of the array.
        createdAt: 'desc',
      },
    ];

    const cursor =
      parsedData.cursor === undefined ? undefined : { id: parsedData.cursor };

    const getManyArgs: MessageFindManyArgs = {
      cursor,
      orderBy,
      skip: parsedData.skip,
      take: parsedData.take,
      where,
    };

    const messages = await db.message.findMany({
      ...messageResourceArgs,
      ...getManyArgs,
    });

    const total = await db.message.count({
      where,
      orderBy,
    });

    const pagedResponseMeta = createResponseBody.pagedResponseOffsetMeta(
      total,
      parsedData.take,
      parsedData.skip,
    );

    return res.json(
      // Reverse newest 10 messages so the latest is at the end of the array.
      createResponseBody.successPagedOffset(
        pagedResponseMeta,
        messages.reverse(),
      ),
    );
  } catch (error) {
    return next(error);
  }
};
