import * as createResponseBody from '@repo/response-json';
import type { ChatResource } from '@repo/server-resources/chat';
import { chatResourceArgs } from '@repo/server-resources/chat';
import { inviteResourceArgs } from '@repo/server-resources/invite';
import type { UserResource } from '@repo/server-resources/user';
import type { RequestHandler } from 'express';
import { client as db } from '../../db/client.mjs';
import { sendFailValidationResponse } from '../../ext/sendFailValidationResponse.mjs';
import { chains as chatChains } from '../../schemas/serverChat.mjs';
import { chains as inviteChains } from '../../schemas/serverInvite.mjs';

export const post: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user as UserResource;
    if (!user) throw new Error('No user in req.user');

    const parseResult = await chatChains.post().safeParseAsync(req.body);
    if (!parseResult.success) {
      return sendFailValidationResponse(req, res, parseResult.error);
    }

    const { invitedUserIds, title } = parseResult.data;
    const createdByUserId = user.id;

    const { chat } = await db.$transaction(async (tx) => {
      const chat = await tx.chat.create({
        data: {
          createdBy: {
            connect: {
              id: createdByUserId,
            },
          },
          title,
          participants: {
            connect: {
              // By default, include the user that created the chat.
              id: createdByUserId,
            },
          },
          // Create invites separately once we have the chat id.
        },
      });

      const invites = await tx.invite.createManyAndReturn({
        data: invitedUserIds.map((invitedUserId) => ({
          createdById: createdByUserId,
          inviteeId: invitedUserId,
          chatId: chat.id,
        })),
      });

      return { chat, invites };
    });

    /**
     * Now return chat with ids and everything else we want.
     * Initially this was part of the transaction, but when
     * using chatResourceInclude it would produce a deprecation
     * warning from pg library - "calling client.query()" when
     * the client is already executing a query is deprecated".
     * But it works fine here. I guess it is a bug.
     */
    const chatResource = await db.chat.findUnique({
      // Spread, so if args change, nothing needs to be updated here.
      ...chatResourceArgs,
      where: {
        id: chat.id,
      },
    });

    return res.json(
      createResponseBody.successSingle(
        chatResource,
        'Chat successfully created',
      ),
    );
  } catch (error) {
    return next(error);
  }
};

export const patch: RequestHandler = async (req, res, next) => {
  try {
    const chatResource = req.resource as ChatResource;

    const parseResult = await chatChains
      .updatePartial()
      .safeParseAsync(req.body);

    if (!parseResult.success) {
      return sendFailValidationResponse(req, res, parseResult.error);
    }

    const parsedData = parseResult.data;

    const updatedChat: ChatResource = await db.chat.update({
      ...chatResourceArgs,
      where: {
        id: chatResource.id,
      },
      data: {
        title: parsedData.title,
      },
    });

    return res.json(
      createResponseBody.successSingle(
        updatedChat,
        'Chat successfully updated',
      ),
    );
  } catch (error) {
    return next(error);
  }
};

export const del: RequestHandler = async (req, res, next) => {
  try {
    const chatResource = req.resource as ChatResource;

    if (chatResource.participants.length > 1) {
      /**
       * Using status code 400 because a participant does have permission, and
       * if they retry later when other users have left, they will succeed.
       */
      return res
        .status(400)
        .json(
          createResponseBody.fail(
            'Cannot delete a chat with more than one participant',
          ),
        );
    }

    await db.chat.delete({
      where: {
        id: chatResource.id,
      },
    });

    return res.json(
      createResponseBody.successSingle(
        chatResource,
        'Chat successfully deleted',
      ),
    );
  } catch (error) {
    return next(error);
  }
};

export const invite: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user as UserResource;
    if (!user) throw new Error('No user in req.user');

    const chatId = req.params.chatId as string;

    const parseResult = await inviteChains.post().safeParseAsync(req.body);
    if (!parseResult.success) {
      return sendFailValidationResponse(req, res, parseResult.error);
    }

    const { invitedUserId } = parseResult.data;
    const createdByUserId = user.id;

    // Check invite doesn't already exist for this chat/invitee.
    const existingInvite = await db.invite.findUnique({
      where: {
        chatId_inviteeId: {
          chatId,
          inviteeId: invitedUserId,
        },
      },
    });

    if (existingInvite) {
      return res
        .status(400)
        .json(
          createResponseBody.fail('User has already been invited to this chat'),
        );
    }

    // Otherwise, we are ok to create a new invite.
    const inviteResource = await db.invite.create({
      ...inviteResourceArgs,
      data: {
        chat: {
          connect: {
            id: chatId,
          },
        },
        createdBy: {
          connect: {
            id: createdByUserId,
          },
        },
        invitee: {
          connect: {
            id: invitedUserId,
          },
        },
      },
    });

    return res.json(
      createResponseBody.successSingle(
        inviteResource,
        'Invite successfully created',
      ),
    );
  } catch (error) {
    return next(error);
  }
};

export const leave: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user) throw new Error('No user in req.user');

    const chatResource = req.resource as ChatResource;

    if (chatResource.participants.length <= 1) {
      // If user is last remaining participant, just delete chat.
      await db.chat.delete({
        where: {
          id: chatResource.id,
        },
      });
    } else {
      /**
       * Otherwise, just remove the user from participants.
       * Prisma will throw an error when trying to disconnect
       * a user that isn't connected in the first place, but
       * since a user has to be a participant in the chat to
       * update it, no need to check if user is a participant
       * here.
       */
      await db.chat.update({
        where: {
          id: chatResource.id,
        },
        data: {
          participants: {
            disconnect: {
              id: user.id,
            },
          },
        },
      });
    }

    return res.json(createResponseBody.success({}, 'Successfully left chat'));
  } catch (error) {
    return next(error);
  }
};

export const getMany: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user) throw new Error('No user in req.user');

    // Get the chats the user is part of.
    const chats = await db.chat.findMany({
      ...chatResourceArgs,
      where: {
        participants: {
          some: {
            id: user.id,
          },
        },
      },
      orderBy: [
        {
          title: 'asc',
        },
        {
          // Tie-breaker to ensure consistent ordering,
          // since many chats can have the same title.
          id: 'asc',
        },
      ],
    });

    // We want to return all user chats at once, so instead
    // of using total and pageSize, just use chats.length.
    const meta = createResponseBody.pagedResponseCursorMeta(
      chats.length,
      chats.length,
      null,
      null,
      null,
    );

    return res.send(createResponseBody.successPagedCursor(meta, chats));
  } catch (error) {
    return next(error);
  }
};
