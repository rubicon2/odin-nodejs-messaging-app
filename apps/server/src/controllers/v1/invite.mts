import * as createResponseBody from '@repo/response-json';
import type { RequestHandler } from 'express';
import { client as db } from '../../db/client.mjs';
import {
  type InviteResource,
  inviteResourceArgs,
} from '../../db/inviteResource.mjs';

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
