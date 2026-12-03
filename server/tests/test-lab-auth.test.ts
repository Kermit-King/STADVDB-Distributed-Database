import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { env } from '../src/config/env.js';

describe('Protected Test Lab Authorization', () => {
  const mutableEnv = env as { testLabEnabled: boolean; testLabKey: string };
  const originalEnabled = mutableEnv.testLabEnabled;
  const originalKey = mutableEnv.testLabKey;

  afterEach(() => {
    mutableEnv.testLabEnabled = originalEnabled;
    mutableEnv.testLabKey = originalKey;
  });

  it('rejects /api/recovery/sync and /api/test-lab/verify with 403 when disabled', async () => {
    mutableEnv.testLabEnabled = false;
    mutableEnv.testLabKey = 'demo-secret';

    const app = await buildApp();
    const syncRes = await app.inject({
      method: 'POST',
      url: '/api/recovery/sync',
      headers: { 'x-test-lab-key': 'demo-secret' },
      payload: { sourceNode: 1, targetNode: 2 },
    });
    expect(syncRes.statusCode).toBe(403);

    const verifyRes = await app.inject({
      method: 'POST',
      url: '/api/test-lab/verify',
      headers: { 'x-test-lab-key': 'demo-secret' },
    });
    expect(verifyRes.statusCode).toBe(403);
    await app.close();
  });

  it('rejects wrong passcode and allows valid passcode when enabled', async () => {
    mutableEnv.testLabEnabled = true;
    mutableEnv.testLabKey = 'demo-secret';

    const app = await buildApp();
    const badRes = await app.inject({
      method: 'POST',
      url: '/api/test-lab/verify',
      headers: { 'x-test-lab-key': 'wrong-key' },
    });
    expect(badRes.statusCode).toBe(403);

    const badTripRes = await app.inject({
      method: 'DELETE',
      url: '/api/trips/1',
      headers: { 'x-test-lab-request': 'true', 'x-test-lab-key': 'wrong-key' },
    });
    expect(badTripRes.statusCode).toBe(403);

    const okRes = await app.inject({
      method: 'POST',
      url: '/api/test-lab/verify',
      headers: { 'x-test-lab-key': 'demo-secret' },
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json()).toMatchObject({ enabled: true, authorized: true });
    await app.close();
  });
});
