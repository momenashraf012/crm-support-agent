import { hashPassword, verifyPassword } from './password.js';

describe('password', () => {
  it('accepts the right password only', async () => {
    const stored = await hashPassword('demo1234');
    expect(stored).not.toContain('demo1234');
    expect(await verifyPassword('demo1234', stored)).toBe(true);
    expect(await verifyPassword('demo1235', stored)).toBe(false);
  });

  it('rejects a broken hash instead of crashing', async () => {
    expect(await verifyPassword('x', '')).toBe(false);
  });
});
