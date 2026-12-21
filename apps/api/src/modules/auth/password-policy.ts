import { BadRequestException } from '@nestjs/common';
import crypto from 'node:crypto';

export const MIN_STRONG_PASSWORD_LENGTH = 12;

export function validateStrongPassword(password: string): void {
  if (!password || password.length < MIN_STRONG_PASSWORD_LENGTH) {
    throw new BadRequestException(
      `Password must be at least ${MIN_STRONG_PASSWORD_LENGTH} characters long.`,
    );
  }
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  if (!hasUpper || !hasLower || !hasDigit || !hasSpecial) {
    throw new BadRequestException(
      'Password must include uppercase, lowercase, number, and special character.',
    );
  }
}

export function generateTemporaryPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const specials = '@#$%!&*?';
  const all = upper + lower + digits + specials;

  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    specials[crypto.randomInt(specials.length)],
  ];

  while (chars.length < Math.max(length, MIN_STRONG_PASSWORD_LENGTH)) {
    chars.push(all[crypto.randomInt(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}
