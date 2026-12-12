import { describe, expect, test } from 'vitest';
import { getApiErrorMessage } from './api';

describe('API error extraction', () => {
  test('returns safe validation details from the backend', () => {
    expect(getApiErrorMessage({
      response: {
        status: 400,
        data: { error: { message: 'Validation failed', details: { email: ['Invalid email'] } } },
      },
    })).toBe('Validation failed: email: Invalid email');
  });

  test('returns a useful message when the API is unavailable', () => {
    expect(getApiErrorMessage({ request: {} })).toContain('Unable to reach the EVENTORA server');
  });

  test('does not expose server internals for 500 responses', () => {
    expect(getApiErrorMessage({
      response: { status: 500, data: { error: { message: 'Mongo connection string and stack trace' } } },
    })).toBe('The EVENTORA server could not complete this request. Please try again later.');
  });
});
