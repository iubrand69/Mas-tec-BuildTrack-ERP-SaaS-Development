import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('MasTec ERP User Theme Preferences (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = String(Date.now()).slice(-6);
  const email = `theme-${suffix}@test.local`;
  const password = 'Password@123';
  let token = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('1. Registers user with safe default themePreference = system, updates to dark/light/system, rejects invalid values, and persists across re-login', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyCode: `THM${suffix}`,
        companyName: `MasTec Theme ${suffix}`,
        stateCode: '29',
        adminFullName: 'Theme Tester',
        adminEmail: email,
        adminPassword: password,
      })
      .expect(201);

    token = reg.body.accessToken;
    expect(reg.body.user.themePreference).toBe('system');

    // Unauthenticated rejected
    await request(app.getHttpServer())
      .patch('/api/v1/auth/preferences')
      .send({ themePreference: 'dark' })
      .expect(401);

    // Invalid theme rejected
    await request(app.getHttpServer())
      .patch('/api/v1/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ themePreference: 'neon_purple' })
      .expect(400);

    // Update to dark
    const patchDark = await request(app.getHttpServer())
      .patch('/api/v1/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ themePreference: 'dark' })
      .expect(200);
    expect(patchDark.body.themePreference).toBe('dark');

    // Verify /auth/me returns dark
    const meDark = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(meDark.body.themePreference).toBe('dark');

    // Verify login returns persisted dark preference
    const relogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(201);
    expect(relogin.body.user.themePreference).toBe('dark');

    // Switch to light, then back to system
    const patchLight = await request(app.getHttpServer())
      .patch('/api/v1/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ themePreference: 'light' })
      .expect(200);
    expect(patchLight.body.themePreference).toBe('light');

    const patchSystem = await request(app.getHttpServer())
      .patch('/api/v1/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ themePreference: 'system' })
      .expect(200);
    expect(patchSystem.body.themePreference).toBe('system');
  });
});
