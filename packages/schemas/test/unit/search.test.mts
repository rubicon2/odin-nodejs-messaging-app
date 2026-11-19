import { describe, expect, it } from 'vitest';
import { chains, fields } from '../../src/search.mjs';

describe('fields', () => {
  describe('cursor', () => {
    describe('success', () => {
      it('given a string, returns it', () => {
        expect(fields.cursor.parse('str')).toStrictEqual('str');
      });

      it('given a non-string, coerces it into one', () => {
        expect(fields.cursor.parse(97)).toStrictEqual('97');
      });
    });
  });

  describe('q', () => {
    describe('success', () => {
      it('given a string, returns it', () => {
        expect(fields.q.parse('str')).toStrictEqual('str');
      });

      it('given a non-string, coerces it into one', () => {
        expect(fields.q.parse(97)).toStrictEqual('97');
      });
    });
  });

  describe('searchUserSortColumn', () => {
    describe('success', () => {
      it.each(['id', 'handle', 'displayName', 'createdAt', 'updatedAt'])(
        'accepts $0',
        (columnName) => {
          expect(fields.searchUserSortColumn.parse(columnName)).toStrictEqual(
            columnName,
          );
        },
      );
    });

    describe('fail', () => {
      it('rejects all other text', () => {
        expect(() => fields.searchUserSortColumn.parse('whatever')).toThrow(
          'Can only order by: id, handle, displayName, createdAt, updatedAt',
        );
      });
    });
  });

  describe('skip', () => {
    describe('success', () => {
      it('given a number greater than or equal to zero, returns it', () => {
        expect(fields.skip.parse(0)).toStrictEqual(0);
      });
    });

    describe('fail', () => {
      it('given a non-number, throws an error', () => {
        expect(() => fields.skip.parse('invalid input')).toThrow(
          'Should be a number',
        );
      });

      it('given a decimal number, throws an error', () => {
        expect(() => fields.skip.parse(3.14)).toThrow(
          'Should be a whole number',
        );
      });

      it('given a negative number, throws an error', () => {
        expect(() => fields.skip.parse(-1)).toThrow(
          'Should be a positive number',
        );
      });
    });
  });

  describe('sortOrder', () => {
    describe('success', () => {
      it('accepts "asc"', () => {
        expect(fields.sortOrder.parse('asc')).toStrictEqual('asc');
      });

      it('accepts "desc"', () => {
        expect(fields.sortOrder.parse('desc')).toStrictEqual('desc');
      });
    });

    describe('fail', () => {
      it('rejects all other text', () => {
        expect(() => fields.sortOrder.parse('whatever')).toThrow(
          'Should be asc or desc',
        );
      });
    });
  });

  describe('take', () => {
    describe('success', () => {
      it('given a number greater than or equal to zero, returns it', () => {
        expect(fields.take.parse(0)).toStrictEqual(0);
      });
    });

    describe('fail', () => {
      it('given a non-number, throws an error', () => {
        expect(() => fields.take.parse('invalid input')).toThrow(
          'Should be a number',
        );
      });

      it('given a decimal number, throws an error', () => {
        expect(() => fields.take.parse(3.14)).toThrow(
          'Should be a whole number',
        );
      });

      it('given a negative number, throws an error', () => {
        expect(() => fields.take.parse(-1)).toThrow(
          'Should be a positive number',
        );
      });
    });
  });
});

describe('chains', () => {
  describe('searchParams', () => {
    // So the defaults don't have to be typed manually over and over.
    const defaultOutput = {
      take: 10,
    };

    const goodInput = {
      take: '10',
      q: 'my query text',
    };

    describe('success', () => {
      it('returns a typed object with the expected fields and types', () => {
        // If something is wrong, zod will throw an error and the test will fail.
        const output = chains.searchParams.parse(goodInput);
        expect(output).toStrictEqual({
          ...goodInput,
          // These get coerced into numbers.
          take: parseInt(goodInput.take, 10),
        });
      });

      describe('default values', () => {
        const output = chains.searchParams.parse({});

        it('has a take of 10', () => {
          expect(output.take).toStrictEqual(10);
        });
      });

      it('coerces a non-string q parameter into a string', () => {
        const output = chains.searchParams.parse({ q: 97 });
        expect(output).toStrictEqual({
          ...defaultOutput,
          q: '97',
        });
      });

      it('coerces a string number take parameter into a number', () => {
        const output = chains.searchParams.parse({ take: '97' });
        expect(output).toStrictEqual({
          ...defaultOutput,
          take: 97,
        });
      });
    });

    describe('fail', () => {
      it('given undefined input, returns an appropriate error', () => {
        expect(() => chains.searchParams.parse(undefined)).toThrow(
          'Should be an object',
        );
      });

      it.each([
        {
          testType: 'non-number take',
          badInput: { take: 'a string' },
          expectedErrorMsg: 'Should be a number',
        },
        {
          testType: 'non-integer take',
          badInput: { take: '3.14' },
          expectedErrorMsg: 'Should be a whole number',
        },
        {
          testType: 'negative take',
          badInput: { take: -1 },
          expectedErrorMsg: 'Should be a positive number',
        },
      ])(
        'returns an appropriate error when given $testType',
        ({ badInput, expectedErrorMsg }) => {
          expect(() =>
            chains.searchParams.parse({ ...goodInput, ...badInput }),
          ).toThrow(expectedErrorMsg);
        },
      );
    });
  });

  describe('searchParamsCursor', () => {
    // So the defaults don't have to be typed manually over and over.
    const defaultOutput = {
      take: 10,
    };

    const goodInput = {
      cursor: 'some-id',
      q: 'my query text',
      take: '10',
    };

    describe('success', () => {
      it('returns a typed object with the expected fields and types', () => {
        // If something is wrong, zod will throw an error and the test will fail.
        const output = chains.searchParamsCursor.parse(goodInput);
        expect(output).toStrictEqual({
          ...goodInput,
          // These get coerced into numbers.
          take: parseInt(goodInput.take, 10),
        });
      });

      describe('default values', () => {
        const output = chains.searchParamsCursor.parse({});

        it('has a take of 10', () => {
          expect(output.take).toStrictEqual(10);
        });
      });

      it('coerces a non-string q parameter into a string', () => {
        const output = chains.searchParamsCursor.parse({ q: 97 });
        expect(output).toStrictEqual({
          ...defaultOutput,
          q: '97',
        });
      });

      it('coerces a non-string cursor parameter into a string', () => {
        const output = chains.searchParamsCursor.parse({ cursor: 97 });
        expect(output).toStrictEqual({
          ...defaultOutput,
          cursor: '97',
        });
      });

      it('coerces a string number take parameter into a number', () => {
        const output = chains.searchParamsCursor.parse({ take: '97' });
        expect(output).toStrictEqual({
          ...defaultOutput,
          take: 97,
        });
      });
    });

    describe('fail', () => {
      it('given undefined input, returns an appropriate error', () => {
        expect(() => chains.searchParamsCursor.parse(undefined)).toThrow(
          'Should be an object',
        );
      });

      it.each([
        {
          testType: 'non-number take',
          badInput: { take: 'a string' },
          expectedErrorMsg: 'Should be a number',
        },
        {
          testType: 'non-integer take',
          badInput: { take: '3.14' },
          expectedErrorMsg: 'Should be a whole number',
        },
        {
          testType: 'negative take',
          badInput: { take: -1 },
          expectedErrorMsg: 'Should be a positive number',
        },
      ])(
        'returns an appropriate error when given $testType',
        ({ badInput, expectedErrorMsg }) => {
          expect(() =>
            chains.searchParamsCursor.parse({ ...goodInput, ...badInput }),
          ).toThrow(expectedErrorMsg);
        },
      );
    });
  });

  describe('searchParamsOffset', () => {
    // So the defaults don't have to be typed manually over and over.
    const defaultOutput = {
      skip: 0,
      take: 10,
    };

    const goodInput = {
      skip: '10',
      q: 'my query text',
      take: '10',
    };

    describe('success', () => {
      it('returns a typed object with the expected fields and types', () => {
        // If something is wrong, zod will throw an error and the test will fail.
        const output = chains.searchParamsOffset.parse(goodInput);
        expect(output).toStrictEqual({
          ...goodInput,
          // These get coerced into numbers.
          skip: parseInt(goodInput.skip, 10),
          take: parseInt(goodInput.take, 10),
        });
      });

      describe('default values', () => {
        const output = chains.searchParamsOffset.parse({});

        it('has a take of 10', () => {
          expect(output.take).toStrictEqual(10);
        });
      });

      it('coerces a non-string q parameter into a string', () => {
        const output = chains.searchParamsOffset.parse({ q: 97 });
        expect(output).toStrictEqual({
          ...defaultOutput,
          q: '97',
        });
      });

      it('coerces a string number skip parameter into a number', () => {
        const output = chains.searchParamsOffset.parse({ skip: '97' });
        expect(output).toStrictEqual({
          ...defaultOutput,
          skip: 97,
        });
      });

      it('coerces a string number take parameter into a number', () => {
        const output = chains.searchParamsOffset.parse({ take: '97' });
        expect(output).toStrictEqual({
          ...defaultOutput,
          take: 97,
        });
      });
    });

    describe('fail', () => {
      it('given undefined input, returns an appropriate error', () => {
        expect(() => chains.searchParamsOffset.parse(undefined)).toThrow(
          'Should be an object',
        );
      });

      it.each([
        {
          testType: 'non-number skip',
          badInput: { skip: 'a string' },
          expectedErrorMsg: 'Should be a number',
        },
        {
          testType: 'non-integer skip',
          badInput: { skip: '3.14' },
          expectedErrorMsg: 'Should be a whole number',
        },
        {
          testType: 'negative skip',
          badInput: { skip: -1 },
          expectedErrorMsg: 'Should be a positive number',
        },
        {
          testType: 'non-number take',
          badInput: { take: 'a string' },
          expectedErrorMsg: 'Should be a number',
        },
        {
          testType: 'non-integer take',
          badInput: { take: '3.14' },
          expectedErrorMsg: 'Should be a whole number',
        },
        {
          testType: 'negative take',
          badInput: { take: -1 },
          expectedErrorMsg: 'Should be a positive number',
        },
      ])(
        'returns an appropriate error when given $testType',
        ({ badInput, expectedErrorMsg }) => {
          expect(() =>
            chains.searchParamsOffset.parse({ ...goodInput, ...badInput }),
          ).toThrow(expectedErrorMsg);
        },
      );
    });
  });

  describe('searchUserParams', () => {
    // So the defaults don't have to be typed manually over and over.
    const defaultOutput = {
      take: 10,
      orderBy: ['handle'],
      sortOrder: ['asc'],
    };

    const goodInput = {
      take: '10',
      cursor: 'some-id-cursor',
      orderBy: ['id', 'handle', 'displayName', 'createdAt', 'updatedAt'],
      sortOrder: ['asc'],
      q: 'whatever',
    };

    describe('success', () => {
      it('returns a typed object with the expected fields and types', () => {
        // If something is wrong, zod will throw an error and the test will fail.
        const output = chains.searchUserParams.parse(goodInput);
        expect(output).toStrictEqual({
          ...goodInput,
          // These get coerced into numbers.
          take: 10,
        });
      });

      describe('default values', () => {
        const output = chains.searchUserParams.parse({});

        it('has a take of 10', () => {
          expect(output.take).toStrictEqual(10);
        });

        it('orders by ascending user handle', () => {
          expect(output.orderBy).toStrictEqual(['handle']);
          expect(output.sortOrder).toStrictEqual(['asc']);
        });
      });

      it('coerces a single orderBy parameter into an array', () => {
        const output = chains.searchUserParams.parse({
          orderBy: 'displayName',
        });
        expect(output).toStrictEqual({
          ...defaultOutput,
          orderBy: ['displayName'],
        });
      });

      it('coerces a single sortOrder parameter into an array', () => {
        const output = chains.searchUserParams.parse({ sortOrder: 'desc' });
        expect(output).toStrictEqual({
          ...defaultOutput,
          sortOrder: ['desc'],
        });
      });
    });

    describe('fail', () => {
      it('given undefined input, returns an appropriate error', () => {
        expect(() => chains.searchUserParams.parse(undefined)).toThrow(
          'Should be an object',
        );
      });

      it.each([
        {
          testType: 'non-number take',
          badInput: { take: 'a string' },
          expectedErrorMsg: 'Should be a number',
        },
        {
          testType: 'non-integer take',
          badInput: { take: '3.14' },
          expectedErrorMsg: 'Should be a whole number',
        },
        {
          testType: 'negative take',
          badInput: { take: -1 },
          expectedErrorMsg: 'Should be a positive number',
        },
        {
          testType: 'bad orderBy column name',
          badInput: { orderBy: '3.14' },
          expectedErrorMsg:
            'Can only order by: id, handle, displayName, createdAt, updatedAt',
        },
      ])(
        'returns an appropriate error when given $testType',
        ({ badInput, expectedErrorMsg }) => {
          expect(() =>
            chains.searchUserParams.parse({ ...goodInput, ...badInput }),
          ).toThrow(expectedErrorMsg);
        },
      );
    });
  });
});
