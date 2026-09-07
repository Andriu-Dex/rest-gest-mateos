import { describe, expect, it } from 'vitest';
import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes passwords with Argon2id and verifies the correct value', async () => {
    const hash = await service.hash('A-secure-password-123');
    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(service.verify(hash, 'A-secure-password-123')).resolves.toBe(true);
    await expect(service.verify(hash, 'incorrect-password')).resolves.toBe(false);
  });
});
