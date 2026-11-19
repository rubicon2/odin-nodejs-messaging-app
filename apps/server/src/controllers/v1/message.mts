import type {
  MessageFindManyArgs,
  MessageOrderByWithRelationInput,
  MessageWhereInput,
} from '@repo/db/prisma/models';
import * as createResponseBody from '@repo/response-json';
import { messageResourceArgs } from '@repo/server-resources/message';
import type { UserResource } from '@repo/server-resources/user';
import type { RequestHandler } from 'express';
import { client as db } from '../../db/client.mjs';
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

    // On this route, order is fixed and cannot be changed by clients.
    const orderBy: MessageOrderByWithRelationInput[] = [
      {
        // So we get the newest ones first in the results. We will
        // reverse this later so the newest are at the end of the array.
        createdAt: 'desc',
      },
      {
        // Tie-breaker to ensure stable sort.
        id: 'asc',
      },
    ];

    const cursor =
      parsedData.cursor === undefined ? undefined : { id: parsedData.cursor };

    const getManyArgs: MessageFindManyArgs = {
      cursor,
      orderBy,
      /**
       * Get an extra message so we can use its id as the next cursor. I think
       * this is preferable to returning the id of the last message in the current
       * set of results and then skipping over it upon the next query, since that
       * could result in zero results if the cursor happens to be right at the end
       * of all results. This way, if we return a null next cursor, it means that
       * there are no more results to get.
       */
      take: parsedData.take + 1,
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

    const results = messages.slice(0, parsedData.take);
    // If take was 10 and there were only 10 results,
    // this will be undefined, which is what we want.
    const nextCursor = messages[parsedData.take];

    const pagedResponseMeta = createResponseBody.pagedResponseCursorMeta(
      total,
      parsedData.take,
      parsedData.cursor,
      null,
      nextCursor?.id,
    );

    return res.json(
      // Reverse newest 10 messages so the latest is at the end of the array.
      createResponseBody.successPagedCursor(
        pagedResponseMeta,
        results.reverse(),
      ),
    );
  } catch (error) {
    return next(error);
  }
};
