import { describe, expect, it } from 'vitest';
import handler from '../api/gemini';

/** Calls the function the way Vercel does and returns the status it answered with. */
async function post(headers: Record<string, string>): Promise<number> {
  process.env.GEMINI_API_KEY = 'test-key';
  let status = 0;
  const res = {
    status(code: number) {
      status = code;
      return res;
    },
    json() {},
    setHeader() {},
  };
  // The body is deliberately unusable, so a request that gets past the origin check stops at 400 and never reaches Google.
  await handler({ method: 'POST', headers: { host: 'app.test', ...headers }, body: {} }, res);
  return status;
}

describe('the AI proxy answers only the site itself', () => {
  it('lets the site through', async () => {
    expect(await post({ origin: 'https://app.test' })).toBe(400);
  });

  it('refuses another site, a request with no Origin, and a garbled one', async () => {
    expect(await post({ origin: 'https://elsewhere.test' })).toBe(403);
    expect(await post({})).toBe(403);
    expect(await post({ origin: 'null' })).toBe(403);
  });
});
