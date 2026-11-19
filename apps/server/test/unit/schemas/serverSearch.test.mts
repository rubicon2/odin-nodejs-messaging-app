import { beforeEach, describe, expect, it } from 'vitest';
import * as z from 'zod';
import { client as db } from '../../../src/db/client.mjs';
import { chains, fields } from '../../../src/schemas/serverSearch.mjs';
import * as dbHelpers from '../../helpers/db.mjs';
import { chatData, dbUserData, messageData } from '../../helpers/dbData.mjs';

const dbChatParticipantData = dbUserData;
const dbChatData = chatData();

beforeEach(dbHelpers.clearDb);

describe('fields', () => {
  describe('messageCursor', () => {
    describe('success', () => {
      it('given a valid message id, returns it', async () => {
        await dbHelpers.postUser(dbChatParticipantData);
        await dbHelpers.postChat(dbChatData);
        const dbMessageData = messageData(
          dbChatData.id,
          dbChatParticipantData.id,
        );

        const message = await db.message.create({
          data: dbMessageData,
        });

        const parseResult = await fields.messageCursor.parseAsync(message.id);
        expect(parseResult).toStrictEqual(message.id);
      });

      it('given undefined, returns it without throwing an error', async () => {
        const parseResult = await fields.messageCursor.parseAsync(undefined);
        expect(parseResult).toStrictEqual(undefined);
      });
    });

    describe('fail', () => {
      it('given an invalid message id, throws an error', async () => {
        await expect(() =>
          fields.messageCursor.parseAsync('invalid-id'),
        ).rejects.toThrow('Message does not exist');
      });
    });
  });

  describe('userCursor', () => {
    describe('success', () => {
      it('given a valid user id, returns it', async () => {
        const user = await dbHelpers.postUser(dbChatParticipantData);

        const parseResult = await fields.userCursor.parseAsync(user.id);
        expect(parseResult).toStrictEqual(user.id);
      });

      it('given undefined, returns it without throwing an error', async () => {
        const parseResult = await fields.userCursor.parseAsync(undefined);
        expect(parseResult).toStrictEqual(undefined);
      });
    });

    describe('fail', () => {
      it('given an invalid user id, throws an error', async () => {
        await expect(() =>
          fields.userCursor.parseAsync('invalid-id'),
        ).rejects.toThrow('User does not exist');
      });
    });
  });
});

describe('chains', () => {
  describe('searchMessageParams', () => {
    const defaults = {
      skip: 0,
      take: 10,
    };

    it('is a function', () => {
      expect(typeof chains.searchMessageParams).toStrictEqual('function');
    });

    describe('returned chain', () => {
      it('given an empty object, parses and returns it with sensible defaults', async () => {
        await dbHelpers.postUser(dbChatParticipantData);
        await dbHelpers.postChat(dbChatData);

        const parsed = await chains.searchMessageParams().parseAsync({});

        expect(parsed).toStrictEqual(defaults);
      });

      it('given an object with valid properties, parses and returns it', async () => {
        await dbHelpers.postUser(dbChatParticipantData);
        await dbHelpers.postChat(dbChatData);

        const input = {
          cursor: undefined,
          q: 'Some string query',
          skip: 10,
          take: 20,
        };
        const parsed = await chains.searchMessageParams().parseAsync(input);

        expect(parsed).toStrictEqual(input);
      });

      it('given an object with a valid messageId cursor, returns it', async () => {
        await dbHelpers.postUser(dbChatParticipantData);
        await dbHelpers.postChat(dbChatData);
        const message = await dbHelpers.postMessage(messageData(dbChatData.id));

        const input = {
          cursor: message.id,
        };
        const parsed = await chains.searchMessageParams().parseAsync(input);

        expect(parsed).toStrictEqual({
          ...defaults,
          ...input,
        });
      });

      it('given an object with an invalid messageId cursor, throws an error', async () => {
        const input = {
          cursor: 'invalid-message-id',
        };
        const parsed = await chains.searchMessageParams().safeParseAsync(input);

        expect(parsed.success).toStrictEqual(false);
        // biome-ignore lint: if parsed.success is false, error must be present.
        expect(z.treeifyError(parsed.error!)).toStrictEqual({
          errors: [],
          properties: {
            cursor: {
              errors: ['Message does not exist'],
            },
          },
        });
      });
    });
  });

  describe('searchUserParams', () => {
    const defaults = {
      take: 10,
      orderBy: ['handle'],
      sortOrder: ['asc']
    };

    it('is a function', () => {
      expect(typeof chains.searchUserParams).toStrictEqual('function');
    });

    describe('returned chain', () => {
      it('given an empty object, parses and returns it with sensible defaults', async () => {
        const parsed = await chains.searchUserParams().parseAsync({});

        expect(parsed).toStrictEqual(defaults);
      });

      it('given an object with valid properties, parses and returns it', async () => {
        const input = {
          cursor: undefined,
          q: 'Some string query',
          take: '20',
        };
        const parsed = await chains.searchUserParams().parseAsync(input);

        expect(parsed).toStrictEqual({
          ...defaults,
          ...input,
          take: parseInt(input.take, 10)
        });
      });

      it('given an object with a valid messageId cursor, returns it', async () => {
        const user = await dbHelpers.postUser(dbChatParticipantData);

        const input = {
          cursor: user.id,
        };
        const parsed = await chains.searchUserParams().parseAsync(input);

        expect(parsed).toStrictEqual({
          ...defaults,
          ...input,
        });
      });

      it('given an object with an invalid userId cursor, throws an error', async () => {
        const input = {
          cursor: 'invalid-user-id',
        };
        const parsed = await chains.searchUserParams().safeParseAsync(input);

        expect(parsed.success).toStrictEqual(false);
        // biome-ignore lint: if parsed.success is false, error must be present.
        expect(z.treeifyError(parsed.error!)).toStrictEqual({
          errors: [],
          properties: {
            cursor: {
              errors: ['User does not exist'],
            },
          },
        });
      });
    });
  });
});
