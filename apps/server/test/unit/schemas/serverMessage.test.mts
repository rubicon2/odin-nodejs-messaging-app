import { beforeEach, describe, expect, it } from 'vitest';
import * as z from 'zod';
import { client as db } from '../../../src/db/client.mjs';
import { chains, fields } from '../../../src/schemas/serverMessage.mjs';
import * as dbHelpers from '../../helpers/db.mjs';
import { chatData, dbUserData, messageData } from '../../helpers/dbData.mjs';

const dbChatParticipantData = dbUserData;
const dbChatData = chatData();

beforeEach(dbHelpers.clearDb);

describe('fields', () => {
  describe('inReplyToMessageId', () => {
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

      const parseResult = await fields.inReplyToMessageId.parseAsync(
        message.id,
      );
      expect(parseResult).toStrictEqual(message.id);
    });

    it('given undefined, returns it without throwing an error', async () => {
      const parseResult = await fields.inReplyToMessageId.parseAsync(undefined);
      expect(parseResult).toStrictEqual(undefined);
    });

    it('given an invalid message id, throws an error', async () => {
      await expect(() =>
        fields.inReplyToMessageId.parseAsync('invalid-id'),
      ).rejects.toThrow('Message does not exist');
    });
  });
});

describe('chains', () => {
  describe('post', () => {
    it('is a function', () => {
      expect(typeof chains.post).toStrictEqual('function');
    });

    describe('returned chain', () => {
      it('given valid data, parses and returns it', async () => {
        await dbHelpers.postUser(dbChatParticipantData);
        await dbHelpers.postChat(dbChatData);
        const input = {
          textContent: 'My message text content',
        };

        const parsed = await chains.post().parseAsync(input);

        expect(parsed).toStrictEqual(input);
      });

      it('given an invalid inReplyToMessageId, returns an appropriate error', async () => {
        /**
         * Test shape of errors by using z.treeifyError, otherwise
         * it seems to be impossible to figure out the actual shape.
         */
        const result = await chains.post().safeParseAsync({
          textContent: 'My message text content',
          inReplyToMessageId: 'invalid-id',
        });

        expect(result.success).toStrictEqual(false);
        // biome-ignore lint: If result.success is true, then result.error must exist.
        expect(z.treeifyError(result.error!)).toStrictEqual({
          errors: [],
          properties: {
            inReplyToMessageId: {
              errors: ['Message does not exist'],
            },
          },
        });
      });
    });
  });
});
