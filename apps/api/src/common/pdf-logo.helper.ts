import * as fs from 'fs';
import * as path from 'path';

let cachedDefaultLogo: Buffer | null | undefined;

function getDefaultLogoBuffer(): Buffer | null {
  if (cachedDefaultLogo !== undefined) return cachedDefaultLogo;
  const candidates = [
    path.resolve(process.cwd(), 'assets/mastec-logo.png'),
    path.resolve(__dirname, '../../../assets/mastec-logo.png'),
    path.resolve(__dirname, '../../assets/mastec-logo.png'),
    path.resolve(process.cwd(), 'apps/api/assets/mastec-logo.png'),
    path.resolve(process.cwd(), 'assets/mastec-logo.jpg'),
    path.resolve(__dirname, '../../../assets/mastec-logo.jpg'),
    path.resolve(__dirname, '../../assets/mastec-logo.jpg'),
    path.resolve(process.cwd(), 'apps/api/assets/mastec-logo.jpg'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        cachedDefaultLogo = fs.readFileSync(p);
        return cachedDefaultLogo;
      }
    } catch {
      // ignore candidate failure
    }
  }
  cachedDefaultLogo = null;
  return null;
}

/**
 * Resolves company logo to a PDFKit-compatible Buffer:
 * - Decodes uploaded data:image/*;base64,... URIs when present
 * - Falls back to the bundled MasTec brand logo PNG asset
 */
export function resolveCompanyLogoBuffer(logoUrl?: string | null): Buffer | null {
  if (logoUrl && logoUrl.startsWith('data:image/') && logoUrl.includes('base64,')) {
    try {
      const b64 = logoUrl.split('base64,')[1];
      if (b64) return Buffer.from(b64, 'base64');
    } catch {
      // Fall back to default MasTec logo
    }
  }
  return getDefaultLogoBuffer();
}
