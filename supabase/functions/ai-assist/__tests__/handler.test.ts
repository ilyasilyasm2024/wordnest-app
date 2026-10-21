import { handle, type Deps } from '../handler';
import { DAILY_LIMIT } from '../logic';

const body = { action: 'suggestTranslation', term: 'apple', sourceLang: 'en', targetLang: 'fr' };
const MODEL_OK = '{"translation":"pomme","example":"An apple.","exampleTranslation":"Une pomme."}';

function deps(overrides: Partial<Deps> = {}): Deps {
  return {
    getUserId: jest.fn(async () => 'user-1'),
    takeQuota: jest.fn(async () => true),
    callModel: jest.fn(async () => MODEL_OK),
    ...overrides,
  };
}

describe('ai-assist handler', () => {
  it('answers a valid request from a signed-in user', async () => {
    const d = deps();
    expect(await handle('Bearer jwt', body, d)).toEqual({
      status: 200,
      body: {
        result: {
          action: 'suggestTranslation',
          translation: 'pomme',
          example: 'An apple.',
          exampleTranslation: 'Une pomme.',
        },
      },
    });
    expect(d.takeQuota).toHaveBeenCalledWith('Bearer jwt', DAILY_LIMIT);
  });

  it('requires a signed-in user', async () => {
    const d = deps({ getUserId: jest.fn(async () => null) });
    expect(await handle(null, body, d)).toEqual({ status: 401, body: { error: 'signedOut' } });
    expect(await handle('Bearer bad', body, d)).toEqual({
      status: 401,
      body: { error: 'signedOut' },
    });
    expect(d.callModel).not.toHaveBeenCalled();
  });

  it('validates input before spending quota or calling the model', async () => {
    const d = deps();
    expect(await handle('Bearer jwt', { ...body, term: '' }, d)).toEqual({
      status: 400,
      body: { error: 'invalidInput' },
    });
    expect(d.takeQuota).not.toHaveBeenCalled();
    expect(d.callModel).not.toHaveBeenCalled();
  });

  it('enforces the daily limit', async () => {
    const d = deps({ takeQuota: jest.fn(async () => false) });
    expect(await handle('Bearer jwt', body, d)).toEqual({
      status: 429,
      body: { error: 'rateLimited' },
    });
    expect(d.callModel).not.toHaveBeenCalled();
  });

  it('reports model and quota failures without leaking details', async () => {
    expect(
      await handle(
        'Bearer jwt',
        body,
        deps({ callModel: jest.fn(async () => Promise.reject(new Error('key'))) }),
      ),
    ).toEqual({ status: 503, body: { error: 'unavailable' } });
    expect(
      await handle(
        'Bearer jwt',
        body,
        deps({ takeQuota: jest.fn(async () => Promise.reject(new Error('db'))) }),
      ),
    ).toEqual({ status: 503, body: { error: 'unavailable' } });
  });

  it('rejects malformed model output', async () => {
    expect(
      await handle(
        'Bearer jwt',
        body,
        deps({ callModel: jest.fn(async () => 'I cannot do that') }),
      ),
    ).toEqual({ status: 502, body: { error: 'badOutput' } });
  });
});
