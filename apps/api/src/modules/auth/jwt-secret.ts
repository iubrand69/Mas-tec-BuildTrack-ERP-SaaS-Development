const DEV_FALLBACK_JWT_SECRET = 'buildtrack-dev-jwt-secret-change-in-production';

export function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (process.env.NODE_ENV === 'production') {
    if (!configured || configured === DEV_FALLBACK_JWT_SECRET || configured.length < 16) {
      throw new Error(
        'JWT_SECRET must be set to a strong secret (at least 16 characters) in production.',
      );
    }
    return configured;
  }
  return configured || DEV_FALLBACK_JWT_SECRET;
}
