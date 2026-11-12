import { convertObjectDatesToStrings } from '@repo/all-dates-to-iso-strings';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { chatResourceArgs } from '../../../src/db/chatResource.mts';
import { client as db } from '../../../src/db/client.mjs';
import { server } from '../../../src/server.mjs';
import {
  createBearerHeader,
  createLoggedInUserAndGetBearerHeader,
} from '../../helpers/auth.mjs';
import * as dbHelpers from '../../helpers/db.mjs';
import * as dbData from '../../helpers/dbData.mjs';

interface ValidationTestCaseData {
  testType: string;
  badData: Record<string, unknown>;
  expectedBodyData: {
    errors: string[];
    properties: Record<
      string,
      { errors: string[]; items?: { errors: string[] }[] }
    >;
  };
  setupFn?: () => void;
}

const validationTestCaseData: Record<string, ValidationTestCaseData> = {
  textContentMissing: {
    testType: 'missing text content',
    badData: { textContent: undefined },
    expectedBodyData: {
      errors: [],
      properties: {
        textContent: {
          errors: ['Required field'],
        },
      },
    },
  },
  textContentTooShort: {
    testType: 'empty textContent',
    badData: { textContent: '' },
    expectedBodyData: {
      errors: [],
      properties: {
        textContent: {
          errors: ['Should be between 1 and 1,000 characters long'],
        },
      },
    },
  },
  textContentTooLong: {
    testType: '1,001+ character textContent',
    badData: { textContent: 'A'.repeat(1001) },
    expectedBodyData: {
      errors: [],
      properties: {
        textContent: {
          errors: ['Should be between 1 and 1,000 characters long'],
        },
      },
    },
  },
  inReplyToMessageIdInvalid: {
    testType: 'invalid inReplyToMessageId',
    badData: { inReplyToMessageId: 'invalid-id' },
    expectedBodyData: {
      errors: [],
      properties: {
        inReplyToMessageId: {
          errors: ['Message does not exist'],
        },
      },
    },
  },
};

const dbChatParticipantData = dbData.dbUserData;
const dbChatData = dbData.chatData();

const baseUrl = '/v1/chat';

beforeEach(dbHelpers.clearDb);

describe('/v1/chat/:chatId/message', () => {
  describe('POST', () => {
    describe('given the correct data', () => {
      it('returns status code 200 and a message', async () => {
        const accessToken = await createLoggedInUserAndGetBearerHeader(
          dbChatParticipantData,
        );

        // Create a chat and add user so we can post a message to it.
        await dbHelpers.postChat(dbChatData);
        await dbHelpers.addUserToChat(dbChatParticipantData.id, dbChatData.id);

        const response = await request(server)
          .post(`${baseUrl}/${dbChatData.id}/message`)
          .set('Authorization', accessToken)
          .send({
            textContent: 'My message text content',
          });

        expect(response.status).toStrictEqual(200);
        expect(response.body.message).toStrictEqual(
          'Message successfully created',
        );
      });

      it('posts a new message to the database and returns it', async () => {
        const accessToken = await createLoggedInUserAndGetBearerHeader(
          dbChatParticipantData,
        );

        await dbHelpers.postChat(dbChatData);
        await dbHelpers.addUserToChat(dbChatParticipantData.id, dbChatData.id);

        const postData = {
          textContent: 'My message text content',
        };

        const response = await request(server)
          .post(`${baseUrl}/${dbChatData.id}/message`)
          .set('Authorization', accessToken)
          .send(postData);

        expect(response.body).toStrictEqual({
          status: 'success',
          message: 'Message successfully created',
          data: {
            item: {
              createdAt: expect.any(String),
              id: expect.any(String),
              inReplyTo: null,
              inReplyToId: null,
              sentBy: {
                displayName: dbChatParticipantData.displayName,
                handle: dbChatParticipantData.handle,
                id: dbChatParticipantData.id,
              },
              sentById: dbChatParticipantData.id,
              textContent: postData.textContent,
            },
          },
        });

        const dbMessage = await db.message.findUnique({
          where: {
            id: response.body.data.item.id,
          },
        });

        expect(dbMessage).not.toBeNull();
      });

      it('given an inReplyToMessageId, connects the correct message', async () => {
        const accessToken = await createLoggedInUserAndGetBearerHeader(
          dbChatParticipantData,
        );

        await dbHelpers.postChat(dbChatData);
        await dbHelpers.addUserToChat(dbChatParticipantData.id, dbChatData.id);

        const messageToReplyTo = await dbHelpers.postMessage(
          dbData.messageData(dbChatData.id, dbChatParticipantData.id),
        );

        const postData = {
          inReplyToMessageId: messageToReplyTo.id,
          textContent: 'My message text content',
        };

        const response = await request(server)
          .post(`${baseUrl}/${dbChatData.id}/message`)
          .set('Authorization', accessToken)
          .send(postData);

        expect(response.body).toStrictEqual({
          status: 'success',
          message: 'Message successfully created',
          data: {
            item: {
              createdAt: expect.any(String),
              id: expect.any(String),
              inReplyTo: {
                createdAt: messageToReplyTo.createdAt.toISOString(),
                id: messageToReplyTo.id,
                sentBy: {
                  displayName: dbChatParticipantData.displayName,
                },
                textContent: messageToReplyTo.textContent,
              },
              inReplyToId: messageToReplyTo.id,
              sentBy: {
                displayName: dbChatParticipantData.displayName,
                handle: dbChatParticipantData.handle,
                id: dbChatParticipantData.id,
              },
              sentById: dbChatParticipantData.id,
              textContent: postData.textContent,
            },
          },
        });

        const dbMessage = await db.message.findUnique({
          where: {
            id: response.body.data.item.id,
          },
        });

        expect(dbMessage).not.toBeNull();
        expect(dbMessage?.inReplyToId).toStrictEqual(messageToReplyTo.id);
      });
    });

    describe('given incorrect data', () => {
      it.each(Object.values(validationTestCaseData))(
        'when $testType, returns status code 400 and an error message',
        async ({ badData, expectedBodyData }) => {
          const accessToken = await createLoggedInUserAndGetBearerHeader(
            dbChatParticipantData,
          );

          await dbHelpers.postChat(dbChatData);
          await dbHelpers.addUserToChat(
            dbChatParticipantData.id,
            dbChatData.id,
          );

          const goodData = {
            textContent: 'My message text content',
          };

          const response = await request(server)
            .post(`${baseUrl}/${dbChatData.id}/message`)
            .set('Authorization', accessToken)
            .send({
              ...goodData,
              ...badData,
            });

          expect(response.status).toStrictEqual(400);
          expect(response.body).toStrictEqual({
            status: 'fail-validation',
            data: expectedBodyData,
          });
        },
      );
    });
  });
});
