import { convertArrayDatesToStrings } from '@repo/all-dates-to-iso-strings';
import { pagedResponseOffsetMeta } from '@repo/response-json';
import type { Response } from 'supertest';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { client as db } from '../../../src/db/client.mjs';
import { messageResourceArgs } from '../../../src/db/messageResource.mts';
import { server } from '../../../src/server.mjs';
import { createLoggedInUserAndGetBearerHeader } from '../../helpers/auth.mjs';
import * as dbHelpers from '../../helpers/db.mjs';
import * as dbData from '../../helpers/dbData.mjs';
import * as fakeData from '../../helpers/fakeData.mjs';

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

const fakeMessageData = fakeData.createFakeMessageDataMultiple(
  dbChatData.id,
  50,
);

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

  describe('GET', () => {
    it('returns status code 200 and by default 10 newest messages in date order, oldest first', async () => {
      const accessToken = await createLoggedInUserAndGetBearerHeader(
        dbChatParticipantData,
      );

      await dbHelpers.postChat(dbChatData);
      await dbHelpers.addUserToChat(dbChatParticipantData.id, dbChatData.id);

      const fakeMessageCount = 20;
      const messages = await db.message.createManyAndReturn({
        ...messageResourceArgs,
        data: fakeMessageData.slice(0, fakeMessageCount),
      });

      const firstTenResults = messages
        // Order to get newest messages first.
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 10)
        // Then reverse, so the latest message is at the bottom.
        .reverse();

      const response = await request(server)
        .get(`${baseUrl}/${dbChatData.id}/message`)
        .set('Authorization', accessToken);

      expect(response.status).toStrictEqual(200);
      expect(response.body).toStrictEqual({
        status: 'success',
        data: {
          meta: pagedResponseOffsetMeta(fakeMessageCount, 10, 0),
          results: convertArrayDatesToStrings(firstTenResults),
        },
      });
    });

    describe('search parameters', () => {
      describe('q', () => {
        it('returns messages that have text content that partially matches (case insensitive)', async () => {
          const accessToken = await createLoggedInUserAndGetBearerHeader(
            dbChatParticipantData,
          );

          await dbHelpers.postChat(dbChatData);
          await dbHelpers.addUserToChat(
            dbChatParticipantData.id,
            dbChatData.id,
          );

          // Create a haystack.
          const fakeMessageCount = 10;
          await db.message.createMany({
            data: fakeMessageData.slice(0, fakeMessageCount),
          });

          // Now plant the needle.
          const messageToFind = await db.message.create({
            ...messageResourceArgs,
            data: {
              chatId: dbChatData.id,
              sentById: dbChatParticipantData.id,
              textContent: crypto.randomUUID(),
            },
          });

          const response = await request(server)
            .get(`${baseUrl}/${dbChatData.id}/message`)
            .set('Authorization', accessToken)
            .query({
              q: messageToFind.textContent.slice(0, 5),
            });

          expect(response.status).toStrictEqual(200);
          expect(response.body).toStrictEqual({
            status: 'success',
            data: {
              // Total is 1 since there should be only one message that matches q.
              meta: pagedResponseOffsetMeta(1, 10, 0),
              results: convertArrayDatesToStrings([messageToFind]),
            },
          });
        });
      });

      describe('skip', () => {
        it('given a number, can be used to page through results until the end', async () => {
          const accessToken = await createLoggedInUserAndGetBearerHeader(
            dbChatParticipantData,
          );

          await dbHelpers.postChat(dbChatData);
          await dbHelpers.addUserToChat(
            dbChatParticipantData.id,
            dbChatData.id,
          );

          const messages = await db.message.createManyAndReturn({
            data: fakeMessageData,
          });

          const defaultPageSize = 10;
          const expectedPageCount = messages.length / defaultPageSize;

          // Just make sure we have enough to page through at least once.
          expect(expectedPageCount).toBeGreaterThan(1);

          let skip = 0;
          let pageCount = 0;

          let response: Response;

          do {
            response = await request(server)
              .get(`${baseUrl}/${dbChatData.id}/message`)
              .set('Authorization', accessToken)
              .query({
                skip,
              });

            expect(response.status).toStrictEqual(200);
            expect(response.body.data.meta).toStrictEqual(
              pagedResponseOffsetMeta(messages.length, defaultPageSize, skip),
            );

            skip += response.body.data.results.length;
            pageCount++;
          } while (!response.body.data.meta.atLastPage);

          expect(pageCount).toStrictEqual(expectedPageCount);
        });

        it('given a non-number, responds with status code 400 and a message', async () => {
          const accessToken = await createLoggedInUserAndGetBearerHeader(
            dbChatParticipantData,
          );

          await dbHelpers.postChat(dbChatData);
          await dbHelpers.addUserToChat(
            dbChatParticipantData.id,
            dbChatData.id,
          );

          const response = await request(server)
            .get(`${baseUrl}/${dbChatData.id}/message`)
            .set('Authorization', accessToken)
            .query({
              skip: 'invalid-value',
            });

          expect(response.status).toStrictEqual(400);
          expect(response.body).toStrictEqual({
            status: 'fail-validation',
            data: {
              errors: [],
              properties: {
                skip: {
                  errors: ['Should be a number'],
                },
              },
            },
          });
        });

        it('given a negative number, responds with status code 400 and a message', async () => {
          const accessToken = await createLoggedInUserAndGetBearerHeader(
            dbChatParticipantData,
          );

          await dbHelpers.postChat(dbChatData);
          await dbHelpers.addUserToChat(
            dbChatParticipantData.id,
            dbChatData.id,
          );

          const response = await request(server)
            .get(`${baseUrl}/${dbChatData.id}/message`)
            .set('Authorization', accessToken)
            .query({
              skip: -1,
            });

          expect(response.status).toStrictEqual(400);
          expect(response.body).toStrictEqual({
            status: 'fail-validation',
            data: {
              errors: [],
              properties: {
                skip: {
                  errors: ['Should be a positive number'],
                },
              },
            },
          });
        });
      });

      describe('take', () => {
        it.each([1, 5, 10, 20, 50])(
          'given a number ($0), can be used to change the pageSize of results',
          async (take) => {
            const accessToken = await createLoggedInUserAndGetBearerHeader(
              dbChatParticipantData,
            );

            await dbHelpers.postChat(dbChatData);
            await dbHelpers.addUserToChat(
              dbChatParticipantData.id,
              dbChatData.id,
            );

            // Since creating fake data is slow, check the existing fake user data
            // to make sure there are enough to test page size properly. This way,
            // we will know for sure that the page size is limited by the parameter.
            expect(fakeMessageData.length).greaterThanOrEqual(50);
            // Post the fake messages and create one extra for a total of 51.
            const messages = await db.message.createManyAndReturn({
              data: [
                ...fakeMessageData,
                fakeData.createFakeMessageData(dbChatData.id),
              ],
            });

            const response = await request(server)
              .get(`${baseUrl}/${dbChatData.id}/message`)
              .set('Authorization', accessToken)
              .query({
                take,
              });

            expect(response.status).toStrictEqual(200);
            expect(response.body.data.meta).toStrictEqual(
              pagedResponseOffsetMeta(messages.length, take, 0),
            );
            expect(response.body.data.results.length).toStrictEqual(take);
          },
        );

        it('given a non-number, responds with status code 400 and a message', async () => {
          const accessToken = await createLoggedInUserAndGetBearerHeader(
            dbChatParticipantData,
          );

          await dbHelpers.postChat(dbChatData);
          await dbHelpers.addUserToChat(
            dbChatParticipantData.id,
            dbChatData.id,
          );

          const response = await request(server)
            .get(`${baseUrl}/${dbChatData.id}/message`)
            .set('Authorization', accessToken)
            .query({
              take: 'invalid-value',
            });

          expect(response.status).toStrictEqual(400);
          expect(response.body).toStrictEqual({
            status: 'fail-validation',
            data: {
              errors: [],
              properties: {
                take: {
                  errors: ['Should be a number'],
                },
              },
            },
          });
        });

        it('given a decimal number, responds with status code 400 and a message', async () => {
          const accessToken = await createLoggedInUserAndGetBearerHeader(
            dbChatParticipantData,
          );

          await dbHelpers.postChat(dbChatData);
          await dbHelpers.addUserToChat(
            dbChatParticipantData.id,
            dbChatData.id,
          );

          const response = await request(server)
            .get(`${baseUrl}/${dbChatData.id}/message`)
            .set('Authorization', accessToken)
            .query({
              take: 3.14,
            });

          expect(response.status).toStrictEqual(400);
          expect(response.body).toStrictEqual({
            status: 'fail-validation',
            data: {
              errors: [],
              properties: {
                take: {
                  errors: ['Should be a whole number'],
                },
              },
            },
          });
        });

        it('given a negative number, responds with status code 400 and a message', async () => {
          const accessToken = await createLoggedInUserAndGetBearerHeader(
            dbChatParticipantData,
          );

          await dbHelpers.postChat(dbChatData);
          await dbHelpers.addUserToChat(
            dbChatParticipantData.id,
            dbChatData.id,
          );

          const response = await request(server)
            .get(`${baseUrl}/${dbChatData.id}/message`)
            .set('Authorization', accessToken)
            .query({
              take: -1,
            });

          expect(response.status).toStrictEqual(400);
          expect(response.body).toStrictEqual({
            status: 'fail-validation',
            data: {
              errors: [],
              properties: {
                take: {
                  errors: ['Should be a positive number'],
                },
              },
            },
          });
        });
      });
    });
  });
});
