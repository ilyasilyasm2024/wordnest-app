import { fakeSupabase } from '@/test-utils/fakeSupabase';

import { aiErrorFromInvoke, createAi } from '../client';

const request = {
  action: 'suggestTranslation' as const,
  term: 'apple',
  sourceLang: 'en',
  targetLang: 'fr',
};
const httpError = (status: number, body: unknown) => ({
  name: 'FunctionsHttpError',
  context: new Response(JSON.stringify(body), { status }),
});

describe('AI client', () => {
  it('sends the request to the ai-assist function and returns the checked result', async () => {
    const fake = fakeSupabase();
    fake.functions.invoke.mockResolvedValueOnce({
      data: { result: { translation: 'pomme', example: '', exampleTranslation: '' } },
      error: null,
    });
    expect(await createAi(fake.client).ask(request)).toEqual({
      ok: true,
      value: {
        action: 'suggestTranslation',
        translation: 'pomme',
        example: '',
        exampleTranslation: '',
      },
    });
    expect(fake.functions.invoke).toHaveBeenCalledWith('ai-assist', { body: request });
  });

  it('refuses invalid input without calling the server', async () => {
    const fake = fakeSupabase();
    expect(await createAi(fake.client).ask({ ...request, term: '' })).toEqual({
      ok: false,
      error: 'invalidInput',
    });
    expect(fake.functions.invoke).not.toHaveBeenCalled();
  });

  it('treats a malformed server answer as an error', async () => {
    const fake = fakeSupabase();
    fake.functions.invoke.mockResolvedValueOnce({ data: { result: { nope: 1 } }, error: null });
    expect(await createAi(fake.client).ask(request)).toEqual({ ok: false, error: 'badOutput' });
  });

  it.each([
    [httpError(429, { error: 'rateLimited' }), 'rateLimited'],
    [httpError(401, {}), 'signedOut'],
    [httpError(503, { error: 'unavailable' }), 'unavailable'],
    [{ name: 'FunctionsFetchError' }, 'network'],
    [new Error('???'), 'unavailable'],
  ])('maps errors (%#)', async (error, kind) => {
    expect(await aiErrorFromInvoke(error)).toBe(kind);
    const fake = fakeSupabase();
    fake.functions.invoke.mockResolvedValueOnce({ data: null, error });
    expect(await createAi(fake.client).ask(request)).toEqual({ ok: false, error: kind });
  });

  it('network exceptions are reported, not thrown', async () => {
    const fake = fakeSupabase();
    fake.functions.invoke.mockRejectedValueOnce(new TypeError('Network request failed'));
    expect(await createAi(fake.client).ask(request)).toEqual({ ok: false, error: 'network' });
  });
});
