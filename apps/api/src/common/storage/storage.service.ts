import { Injectable, Logger } from '@nestjs/common';
import crypto from 'node:crypto';

export type StorageDriver = 's3' | 'inline';

export interface UploadObjectInput {
  companyId: string;
  folder:
    | 'product-images'
    | 'construction-drawings'
    | 'quotations'
    | 'invoices'
    | 'client-documents'
    | 'interior-references'
    | 'pdf-reports';
  fileName: string;
  contentType: string;
  body: Buffer;
}

export interface UploadObjectResult {
  driver: StorageDriver;
  key: string;
  url: string;
  sizeBytes: number;
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  getDriver(): StorageDriver {
    const requested = process.env.STORAGE_DRIVER?.trim().toLowerCase();
    if (requested === 'inline') {
      return 'inline';
    }
    if (this.isS3Configured()) {
      return 's3';
    }
    return 'inline';
  }

  isS3Configured(): boolean {
    return Boolean(
      process.env.S3_ENDPOINT?.trim() &&
        process.env.S3_ACCESS_KEY?.trim() &&
        process.env.S3_SECRET_KEY?.trim() &&
        process.env.S3_BUCKET?.trim(),
    );
  }

  getStatus() {
    return {
      driver: this.getDriver(),
      s3Configured: this.isS3Configured(),
      bucket: this.isS3Configured() ? process.env.S3_BUCKET?.trim() : null,
    };
  }

  buildTenantKey(companyId: string, folder: UploadObjectInput['folder'], fileName: string): string {
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'file';
    const uniquePrefix = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    return `tenants/${companyId}/${folder}/${uniquePrefix}-${safeName}`;
  }

  async putObject(input: UploadObjectInput): Promise<UploadObjectResult> {
    const key = this.buildTenantKey(input.companyId, input.folder, input.fileName);

    if (this.getDriver() !== 's3') {
      const base64 = input.body.toString('base64');
      return {
        driver: 'inline',
        key,
        url: `data:${input.contentType};base64,${base64}`,
        sizeBytes: input.body.byteLength,
      };
    }

    const endpoint = process.env.S3_ENDPOINT!.trim().replace(/\/+$/, '');
    const bucket = process.env.S3_BUCKET!.trim();
    const region = process.env.S3_REGION?.trim() || 'auto';
    const accessKey = process.env.S3_ACCESS_KEY!.trim();
    const secretKey = process.env.S3_SECRET_KEY!.trim();
    const publicBaseUrl = process.env.S3_PUBLIC_URL?.trim().replace(/\/+$/, '');

    const targetUrl = new URL(`${endpoint}/${bucket}/${key}`);
    const payloadHash = sha256Hex(input.body);
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);

    const headers: Record<string, string> = {
      host: targetUrl.host,
      'content-type': input.contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    };

    const signedHeaders = Object.keys(headers).sort().join(';');
    const canonicalHeaders = Object.keys(headers)
      .sort()
      .map((k) => `${k}:${headers[k]}\n`)
      .join('');

    const canonicalRequest = [
      'PUT',
      targetUrl.pathname,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

    const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const res = await fetch(targetUrl.toString(), {
      method: 'PUT',
      headers: {
        ...headers,
        Authorization: authorization,
      },
      body: new Uint8Array(input.body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      this.logger.error(`S3 upload failed (${res.status}) for key ${key}`);
      throw new Error(`Object storage upload failed with status ${res.status}: ${errText.slice(0, 200)}`);
    }

    return {
      driver: 's3',
      key,
      url: publicBaseUrl ? `${publicBaseUrl}/${key}` : targetUrl.toString(),
      sizeBytes: input.body.byteLength,
    };
  }
}
