import { StorageService } from './storage.service';

describe('StorageService (S3-Compatible & Tenant-Isolated Abstraction)', () => {
  const prevEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...prevEnv };
  });

  it('defaults to inline driver when S3 env vars are not set', async () => {
    delete process.env.S3_ENDPOINT;
    delete process.env.S3_ACCESS_KEY;
    delete process.env.S3_SECRET_KEY;
    delete process.env.S3_BUCKET;
    delete process.env.STORAGE_DRIVER;

    const svc = new StorageService();
    expect(svc.getDriver()).toBe('inline');
    expect(svc.isS3Configured()).toBe(false);

    const res = await svc.putObject({
      companyId: 'comp-123',
      folder: 'quotations',
      fileName: 'quote 1.pdf',
      contentType: 'application/pdf',
      body: Buffer.from('%PDF-1.4'),
    });

    expect(res.driver).toBe('inline');
    expect(res.key).toMatch(/^tenants\/comp-123\/quotations\/.*-quote_1\.pdf$/);
    expect(res.url).toMatch(/^data:application\/pdf;base64,/);
  });

  it('switches to s3 driver when S3 env vars are configured', () => {
    process.env.S3_ENDPOINT = 'https://r2.example.com';
    process.env.S3_ACCESS_KEY = 'key';
    process.env.S3_SECRET_KEY = 'secret';
    process.env.S3_BUCKET = 'buildtrack-docs';

    const svc = new StorageService();
    expect(svc.getDriver()).toBe('s3');
    expect(svc.getStatus()).toEqual({
      driver: 's3',
      s3Configured: true,
      bucket: 'buildtrack-docs',
    });
  });
});
