import { convertObjectDatesToStrings } from '@repo/all-dates-to-iso-strings';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { client as db } from '../../../src/db/client.mjs';
import { inviteResourceArgs } from '../../../src/db/inviteResource.mts';
import { server } from '../../../src/server.mjs';
import { createLoggedInUserAndGetBearerHeader } from '../../helpers/auth.mjs';
import * as dbHelpers from '../../helpers/db.mjs';
import * as dbData from '../../helpers/dbData.mjs';

const dbChatParticipantUserData = dbData.dbUserData;
const dbInvitedUserData = dbData.dbUserData2;
const dbChatData = dbData.chatData(dbChatParticipantUserData.id);

beforeEach(dbHelpers.clearDb);

describe('/v1/invite', () => {
  const baseUrl = '/v1/invite';

  describe('GET', () => {
    const dbChatParticipantUserData = dbData.dbUserData;
    const dbInvitedUserData = dbData.dbUserData2;
    const dbChatData = dbData.chatData(dbChatParticipantUserData.id);

    it('returns status code 200', async () => {
      const accessToken = await createLoggedInUserAndGetBearerHeader(
        dbChatParticipantUserData,
      );

      const response = await request(server)
        .get(baseUrl)
        .set('Authorization', accessToken);

      expect(response.status).toStrictEqual(200);
      expect(response.body).toStrictEqual({
        status: 'success',
        data: {
          meta: {
            total: 0,
            pageSize: 0,
            cursor: null,
            previous: null,
            next: null,
          },
          results: [],
        },
      });
    });

    it('returns invites created by the logged in user', async () => {
      const accessToken = await createLoggedInUserAndGetBearerHeader(
        dbChatParticipantUserData,
      );

      // Post a user and chat so an invite can be created.
      await dbHelpers.postUser(dbInvitedUserData);
      await dbHelpers.postChat(dbChatData);
      await dbHelpers.addUserToChat(
        dbChatParticipantUserData.id,
        dbChatData.id,
      );
      const invite = await dbHelpers.postInvite(
        dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          dbChatData.id,
        ),
      );

      // Get chat with resource args so it is easier to compare.
      const inviteResource = await db.invite.findUnique({
        ...inviteResourceArgs,
        where: {
          id: invite.id,
        },
      });

      const response = await request(server)
        .get(baseUrl)
        .set('Authorization', accessToken)
        .send();

      expect(response.status).toStrictEqual(200);
      expect(response.body).toStrictEqual({
        status: 'success',
        data: {
          meta: {
            total: 1,
            pageSize: 1,
            cursor: null,
            previous: null,
            next: null,
          },
          // biome-ignore lint: We know that inviteResource is not null.
          results: [convertObjectDatesToStrings(inviteResource!)],
        },
      });
    });

    it('returns invites sent to the logged in user', async () => {
      const accessToken =
        await createLoggedInUserAndGetBearerHeader(dbInvitedUserData);

      // Post a user and chat so an invite can be created.
      await dbHelpers.postUser(dbChatParticipantUserData);
      await dbHelpers.postChat(dbChatData);
      await dbHelpers.addUserToChat(
        dbChatParticipantUserData.id,
        dbChatData.id,
      );
      const invite = await dbHelpers.postInvite(
        dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          dbChatData.id,
        ),
      );

      // Get chat with resource args so it is easier to compare.
      const inviteResource = await db.invite.findUnique({
        ...inviteResourceArgs,
        where: {
          id: invite.id,
        },
      });

      const response = await request(server)
        .get(baseUrl)
        .set('Authorization', accessToken)
        .send();

      expect(response.status).toStrictEqual(200);
      expect(response.body).toStrictEqual({
        status: 'success',
        data: {
          meta: {
            total: 1,
            pageSize: 1,
            cursor: null,
            previous: null,
            next: null,
          },
          // biome-ignore lint: We know that inviteResource is not null.
          results: [convertObjectDatesToStrings(inviteResource!)],
        },
      });
    });

    it('does not return invites unrelated to the user', async () => {
      const dbUninvitedUserData = {
        ...dbData.dbUserData,
        id: 'third-user-id',
        handle: 'uninvited_user',
      };

      const accessToken =
        await createLoggedInUserAndGetBearerHeader(dbUninvitedUserData);

      // Post another couple users, a chat an invite from one to the other.
      await dbHelpers.postUser(dbChatParticipantUserData);
      await dbHelpers.postUser(dbInvitedUserData);
      await dbHelpers.postChat(dbChatData);
      await dbHelpers.addUserToChat(
        dbChatParticipantUserData.id,
        dbChatData.id,
      );
      await dbHelpers.postInvite(
        dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          dbChatData.id,
        ),
      );

      const response = await request(server)
        .get(baseUrl)
        .set('Authorization', accessToken);

      expect(response.status).toStrictEqual(200);
      expect(response.body).toStrictEqual({
        status: 'success',
        data: {
          meta: {
            total: 0,
            pageSize: 0,
            cursor: null,
            previous: null,
            next: null,
          },
          results: [],
        },
      });
    });
  });
});

describe('/v1/invite/:inviteId', () => {
  const baseUrl = '/v1/invite';

  describe('DELETE', () => {
    it('given an invalid inviteId param, returns status code 404 and a message', async () => {
      const bearerToken = await createLoggedInUserAndGetBearerHeader(
        dbChatParticipantUserData,
      );

      const response = await request(server)
        .delete(`${baseUrl}/invalid-id`)
        .set('Authorization', bearerToken);

      expect(response.statusCode).toStrictEqual(404);
      expect(response.body).toStrictEqual({
        status: 'fail',
        message: 'Not found',
      });
    });

    describe('given a valid inviteId param', () => {
      it('deletes the invite from the database and returns it', async () => {
        const bearerToken = await createLoggedInUserAndGetBearerHeader(
          dbChatParticipantUserData,
        );

        // Since whether invite can be deleted depends on its creator,
        // don't need to bother adding the user to the chat in this test.
        await dbHelpers.postChat(dbChatData);
        // But need another user to satisfy foreign key constraints.
        await dbHelpers.postUser(dbInvitedUserData);

        const dbInviteData = dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          dbChatData.id,
        );
        const invite = await dbHelpers.postInvite(dbInviteData);

        // dbHelpers return plain objects with no omissions or includes.
        // Get it with the includes as returned by server for easier comparison.
        const inviteWithIncludes = await db.invite.findUnique({
          ...inviteResourceArgs,
          where: {
            id: invite.id,
          },
        });

        const response = await request(server)
          .delete(`${baseUrl}/${invite.id}`)
          .set('Authorization', bearerToken);

        expect(response.statusCode).toStrictEqual(200);
        expect(response.body).toStrictEqual({
          status: 'success',
          message: 'Invite successfully deleted',
          data: {
            // biome-ignore lint: We know this is not going to be null.
            item: convertObjectDatesToStrings(inviteWithIncludes!),
          },
        });

        // Check it is gone from the database.
        const deletedInvite = await db.invite.findUnique({
          where: {
            id: invite.id,
          },
        });

        expect(deletedInvite).toBeNull();
      });
    });
  });
});

describe('/v1/invite/:inviteId/accept', () => {
  const baseUrl = '/v1/invite';

  describe('POST', () => {
    it("given the invitee's access token, responds with status code 200 and a message", async () => {
      const accessToken =
        await createLoggedInUserAndGetBearerHeader(dbInvitedUserData);

      await dbHelpers.postUser(dbChatParticipantUserData);
      const chat = await dbHelpers.postChat(dbChatData);
      const invite = await dbHelpers.postInvite(
        dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          chat.id,
        ),
      );

      const response = await request(server)
        .post(`${baseUrl}/${invite.id}/accept`)
        .set('Authorization', accessToken);

      expect(response.status).toStrictEqual(200);
      expect(response.body).toStrictEqual({
        status: 'success',
        message: 'Successfully accepted invite',
        data: {},
      });
    });

    it('adds the invited user to the chat participants', async () => {
      const accessToken =
        await createLoggedInUserAndGetBearerHeader(dbInvitedUserData);

      await dbHelpers.postUser(dbChatParticipantUserData);
      const chat = await dbHelpers.postChat(dbChatData);
      const invite = await dbHelpers.postInvite(
        dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          chat.id,
        ),
      );

      // Check invited user isn't already in chat participants before route is accessed.
      let dbChat = await db.chat.findUnique({
        where: {
          id: chat.id,
        },
        include: {
          participants: true,
        },
      });

      expect(dbChat).not.toBeNull();
      expect(
        dbChat?.participants.map((p) => p.id).includes(dbInvitedUserData.id),
      ).toStrictEqual(false);

      const response = await request(server)
        .post(`${baseUrl}/${invite.id}/accept`)
        .set('Authorization', accessToken);

      // Just to make sure the response was successful before making assertions.
      expect(response.status).toStrictEqual(200);

      dbChat = await db.chat.findUnique({
        where: {
          id: chat.id,
        },
        include: {
          participants: true,
        },
      });

      // Now invite has been accepted, invited user's id should be in participant ids.
      expect(
        dbChat?.participants.map((p) => p.id).includes(dbInvitedUserData.id),
      ).toStrictEqual(true);
    });

    it('deletes the invite', async () => {
      const accessToken =
        await createLoggedInUserAndGetBearerHeader(dbInvitedUserData);

      await dbHelpers.postUser(dbChatParticipantUserData);
      const chat = await dbHelpers.postChat(dbChatData);
      const invite = await dbHelpers.postInvite(
        dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          chat.id,
        ),
      );

      const response = await request(server)
        .post(`${baseUrl}/${invite.id}/accept`)
        .set('Authorization', accessToken);

      // Just to make sure the response was successful before making assertions.
      expect(response.status).toStrictEqual(200);

      const dbInvites = await db.invite.findMany({
        where: {
          chatId: dbChatData.id,
          inviteeId: dbInvitedUserData.id,
        },
      });

      expect(dbInvites.length).toStrictEqual(0);
    });
  });
});

describe('/v1/invite/:inviteId/reject', () => {
  const baseUrl = '/v1/invite';

  describe('POST', () => {
    it("given the invitee's access token, responds with status code 200 and a message", async () => {
      const accessToken =
        await createLoggedInUserAndGetBearerHeader(dbInvitedUserData);

      await dbHelpers.postUser(dbChatParticipantUserData);
      const chat = await dbHelpers.postChat(dbChatData);
      const invite = await dbHelpers.postInvite(
        dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          chat.id,
        ),
      );

      const response = await request(server)
        .post(`${baseUrl}/${invite.id}/reject`)
        .set('Authorization', accessToken);

      expect(response.status).toStrictEqual(200);
      expect(response.body).toStrictEqual({
        status: 'success',
        message: 'Successfully rejected invite',
        data: {},
      });
    });

    it('does not add the invited user to the chat participants', async () => {
      const accessToken =
        await createLoggedInUserAndGetBearerHeader(dbInvitedUserData);

      await dbHelpers.postUser(dbChatParticipantUserData);
      const chat = await dbHelpers.postChat(dbChatData);
      const invite = await dbHelpers.postInvite(
        dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          chat.id,
        ),
      );

      // Check invited user isn't already in chat participants before route is accessed.
      let dbChat = await db.chat.findUnique({
        where: {
          id: chat.id,
        },
        include: {
          participants: true,
        },
      });

      expect(dbChat).not.toBeNull();
      expect(
        dbChat?.participants.map((p) => p.id).includes(dbInvitedUserData.id),
      ).toStrictEqual(false);

      const response = await request(server)
        .post(`${baseUrl}/${invite.id}/reject`)
        .set('Authorization', accessToken);

      // Just to make sure the response was successful before making assertions.
      expect(response.status).toStrictEqual(200);

      dbChat = await db.chat.findUnique({
        where: {
          id: chat.id,
        },
        include: {
          participants: true,
        },
      });

      // Now invite has been accepted, invited user's id should be in participant ids.
      expect(
        dbChat?.participants.map((p) => p.id).includes(dbInvitedUserData.id),
      ).toStrictEqual(false);
    });

    it('deletes the invite', async () => {
      const accessToken =
        await createLoggedInUserAndGetBearerHeader(dbInvitedUserData);

      await dbHelpers.postUser(dbChatParticipantUserData);
      const chat = await dbHelpers.postChat(dbChatData);
      const invite = await dbHelpers.postInvite(
        dbData.inviteData(
          dbChatParticipantUserData.id,
          dbInvitedUserData.id,
          chat.id,
        ),
      );

      const response = await request(server)
        .post(`${baseUrl}/${invite.id}/reject`)
        .set('Authorization', accessToken);

      // Just to make sure the response was successful before making assertions.
      expect(response.status).toStrictEqual(200);

      const dbInvites = await db.invite.findMany({
        where: {
          chatId: dbChatData.id,
          inviteeId: dbInvitedUserData.id,
        },
      });

      expect(dbInvites.length).toStrictEqual(0);
    });
  });
});
