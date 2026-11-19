import * as createResponseBody from '@repo/response-json';
import type { InviteResource } from '@repo/server-resources/invite';
import { inviteResourceArgs } from '@repo/server-resources/invite';
import type { RequestHandler } from 'express';
import { client as db } from '../../db/client.mjs';

export const accept: RequestHandler = async (req, res, next) => {
  try {
    const inviteResource = req.resource as InviteResource;

    await db.$transaction(async (tx) => {
      await tx.chat.update({
        where: {
          id: inviteResource.chatId,
        },
        data: {
          participants: {
            connect: {
              id: inviteResource.inviteeId,
            },
          },
        },
      });

      // Delete all invites to this chat, not just the one that has been accepted.
      await tx.invite.deleteMany({
        where: {
          chatId: inviteResource.chatId,
          inviteeId: inviteResource.inviteeId,
        },
      });
    });

    return res.json(
      createResponseBody.success({}, 'Successfully accepted invite'),
    );
  } catch (error) {
    return next(error);
  }
};

export const reject: RequestHandler = async (req, res, next) => {
  try {
    const inviteResource = req.resource as InviteResource;

    // Delete all invites to this chat, not just the one that has been accepted.
    await db.invite.deleteMany({
      where: {
        chatId: inviteResource.chatId,
        inviteeId: inviteResource.inviteeId,
      },
    });

    return res.json(
      createResponseBody.success({}, 'Successfully rejected invite'),
    );
  } catch (error) {
    return next(error);
  }
};

export const del: RequestHandler = async (req, res, next) => {
  try {
    const inviteResource = req.resource as InviteResource;

    await db.invite.delete({
      where: {
        id: inviteResource.id,
      },
    });

    return res.json(
      createResponseBody.successSingle(
        inviteResource,
        'Invite successfully deleted',
      ),
    );
  } catch (error) {
    return next(error);
  }
};

export const getMany: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user) throw new Error('No user in req.user');

    const invites = await db.invite.findMany({
      ...inviteResourceArgs,
      where: {
        OR: [
          {
            invitee: {
              id: user.id,
            },
          },
          {
            createdBy: {
              id: user.id,
            },
          },
        ],
      },
      orderBy: [
        {
          createdAt: 'desc',
        },
        {
          // Tie-breaker to ensure consistent ordering,
          // since many chats can have the same title.
          id: 'asc',
        },
      ],
    });

    // We want to return all invites at once, so instead of
    // using total and pageSize, just use invites.length.
    const meta = createResponseBody.pagedResponseCursorMeta(
      invites.length,
      invites.length,
      null,
      null,
      null,
    );

    return res.send(createResponseBody.successPagedCursor(meta, invites));
  } catch (error) {
    return next(error);
  }
};
