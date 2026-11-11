import { describe, expect, it } from 'vitest';
import { chains, fields } from '../../src/message.mjs';

/**
 * To create a string of a specific length.
 */
function createRepeatingString(length: number): string {
  const chars: string[] = [];
  for (let i = 0; i < length; i++) {
    chars.push('A');
  }
  return chars.join('');
}

const overlongMessage = createRepeatingString(1001);

const chainValidationTestCaseData = {
  missingTitle: {
    testType: 'missing title',
    badInput: { textContent: undefined },
    expectedErrorMsg: 'Required field',
  },
  shortTextContent: {
    testType: 'empty textContent',
    badInput: { textContent: '' },
    expectedErrorMsg: 'Should be between 1 and 1,000 characters long',
  },
  longTextContent: {
    testType: 'overlong textContent',
    badInput: { textContent: overlongMessage },
    expectedErrorMsg: 'Should be between 1 and 1,000 characters long',
  },
};

describe('fields', () => {
  describe('textContent', () => {
    describe('success', () => {
      it('returns a string', () => {
        const input = 'my message text content';
        expect(fields.textContent.parse(input)).toStrictEqual(input);
      });
    });

    describe('fail', () => {
      it.each([
        {
          testType: 'input is undefined',
          badInput: undefined,
          expectedMessage: 'Required field',
        },
        {
          testType: 'input is zero characters',
          badInput: '',
          expectedMessage: 'Should be between 1 and 1,000 characters long',
        },
        {
          testType: 'input is over 1,000 characters',
          badInput: overlongMessage,
          expectedMessage: 'Should be between 1 and 1,000 characters long',
        },
      ])(
        `returns an appropriate error when $testType`,
        ({ badInput, expectedMessage }) => {
          expect(() => fields.textContent.parse(badInput)).toThrow(
            expectedMessage,
          );
        },
      );
    });
  });

  describe('inReplyToMessageId', () => {
    describe('success', () => {
      it('returns the message id', () => {
        const input = crypto.randomUUID();
        expect(fields.inReplyToMessageId.parse(input)).toStrictEqual(input);
      });

      it('is always optional and accepts undefined without throwing an error', () => {
        expect(() => fields.inReplyToMessageId.parse(undefined)).not.toThrow();
      });
    });
  });
});

describe('chains', () => {
  describe('post', () => {
    const goodInput = {
      textContent: 'My message text content',
      inReplyToMessageId: crypto.randomUUID(),
    };

    describe('success', () => {
      it('returns a typed object with the expected fields and types', () => {
        // If something is wrong, zod will throw an error and the test will fail.
        const output = chains.post.parse(goodInput);
        expect(output).toStrictEqual(goodInput);
      });

      it('accepts undefined inReplyToMessageId', () => {
        const input = { textContent: goodInput.textContent };
        const output = chains.post.parse(input);
        expect(output).toStrictEqual(input);
      });
    });

    describe('fail', () => {
      it('given undefined input, returns an appropriate error', () => {
        expect(() => chains.post.parse(undefined)).toThrow(
          'Should be an object',
        );
      });

      it.each(Object.values(chainValidationTestCaseData))(
        'returns an appropriate error when given $testType',
        ({ badInput, expectedErrorMsg }) => {
          expect(() =>
            chains.post.parse({ ...goodInput, ...badInput }),
          ).toThrow(expectedErrorMsg);
        },
      );
    });
  });
});
