import { jest } from '@jest/globals';
import { AppError } from '../src/utils/AppError.js';
import { rejectMongoOperators } from '../src/middleware/sanitizeRequest.js';
import { validateImageContent } from '../src/middleware/upload.js';
import { optionalDateFromQuery, paginationFromQuery } from '../src/utils/validation.js';
import { csvCell } from '../src/controllers/dashboardController.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function runMiddleware(middleware, req) {
  return new Promise((resolve) => {
    middleware(req, {}, (error) => resolve(error));
  });
}

describe('security helpers', () => {
  test('rejects MongoDB operators in request data', async () => {
    const error = await runMiddleware(rejectMongoOperators, {
      body: { email: { $ne: null } },
      query: {},
      params: {},
    });
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(400);
  });

  test('validates pagination and rejects malformed values', () => {
    expect(paginationFromQuery({ page: '2', limit: '100' }, { defaultLimit: 20, maxLimit: 50 }))
      .toEqual({ page: 2, limit: 50 });
    expect(() => paginationFromQuery({ page: 'invalid' })).toThrow('Invalid page');
  });

  test('rejects invalid date filters', () => {
    expect(() => optionalDateFromQuery('not-a-date', 'date')).toThrow('Invalid date');
  });

  test('neutralizes spreadsheet formulas in CSV cells', () => {
    expect(csvCell('=HYPERLINK("https://example.com")')).toBe('"\'=HYPERLINK(""https://example.com"")"');
    expect(csvCell('  +SUM(A1:A2)')).toBe('"\'  +SUM(A1:A2)"');
    expect(csvCell('Regular value')).toBe('"Regular value"');
  });

  test('does not expose internal error messages for server failures', () => {
    const originalError = console.error;
    console.error = jest.fn();
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    const error = new Error('database password: secret');

    errorHandler(error, {
      correlationId: 'test-correlation-id',
      method: 'GET',
      originalUrl: '/api/private',
    }, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      error: { message: 'Unexpected server error' },
    });
    expect(console.error).toHaveBeenCalled();
    console.error = originalError;
  });

  test('accepts valid image signatures and rejects disguised files', async () => {
    const valid = await runMiddleware(validateImageContent, {
      file: { buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) },
    });
    expect(valid).toBeUndefined();

    const invalid = await runMiddleware(validateImageContent, {
      file: { buffer: Buffer.from('not-an-image') },
    });
    expect(invalid.statusCode).toBe(400);
  });
});
