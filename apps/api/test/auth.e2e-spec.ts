import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PasswordService } from '../src/auth/password.service.js';
import { UserRole } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const prefix = `e2e_${Date.now()}`;
const adminPassword = 'AdminPassword123';
const staffPassword = 'StaffPassword123';

describe('Authentication, users, roles and branches (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminId: string;
  let staffId: string;
  let branchId: string;
  let adminAgent: ReturnType<typeof request.agent>;
  let staffAgent: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-with-at-least-32-characters';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-with-at-least-32-characters';
    process.env.NODE_ENV = 'test';
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
    adminAgent = request.agent(app.getHttpServer());
    staffAgent = request.agent(app.getHttpServer());
    prisma = app.get(PrismaService);
    const passwords = app.get(PasswordService);
    const admin = await prisma.user.create({
      data: { username: `${prefix}_admin`, firstName: 'Admin', lastName: 'E2E', role: UserRole.ADMIN, passwordHash: await passwords.hash(adminPassword) },
    });
    adminId = admin.id;
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.user.deleteMany({ where: { username: { startsWith: prefix } } });
      await prisma.branch.deleteMany({ where: { code: { startsWith: prefix.toUpperCase() } } });
    }
    if (app) await app.close();
  });

  it('1. health works with PostgreSQL', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200).expect({ status: 'ok', database: 'connected' });
  });

  it('2. ADMIN can log in and receives HttpOnly cookies without tokens in JSON', async () => {
    const response = await adminAgent.post('/api/auth/login').send({ username: `${prefix}_ADMIN`, password: adminPassword }).expect(201);
    expect(response.body.role).toBe('ADMIN');
    expect(response.body.passwordHash).toBeUndefined();
    expect(response.body.accessToken).toBeUndefined();
    expect(String(response.headers['set-cookie'])).toContain('rg_access=');
    expect(String(response.headers['set-cookie'])).toContain('HttpOnly');
  });

  it('3. invalid login returns 401 with a generic message', async () => {
    const response = await request(app.getHttpServer()).post('/api/auth/login').send({ username: `${prefix}_admin`, password: 'WrongPassword123' }).expect(401);
    expect(response.body.message).toBe('Usuario o contraseña incorrectos.');
  });

  it('4. inactive user cannot log in', async () => {
    const passwords = app.get(PasswordService);
    await prisma.user.create({ data: { username: `${prefix}_inactive`, firstName: 'Inactive', lastName: 'User', role: UserRole.STAFF, isActive: false, passwordHash: await passwords.hash(staffPassword) } });
    await request(app.getHttpServer()).post('/api/auth/login').send({ username: `${prefix}_inactive`, password: staffPassword }).expect(401);
  });

  it('5. /auth/me without a session returns 401', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });

  it('6. /auth/me with a session returns the current user', async () => {
    const response = await adminAgent.get('/api/auth/me').expect(200);
    expect(response.body.id).toBe(adminId);
    expect(response.body.passwordHash).toBeUndefined();
  });

  it('7. ADMIN can create STAFF', async () => {
    const response = await adminAgent.post('/api/users').send({ username: `${prefix}_staff`, firstName: 'Staff', lastName: 'E2E', role: 'STAFF', password: staffPassword }).expect(201);
    staffId = response.body.id;
    expect(response.body.role).toBe('STAFF');
    expect(response.body.passwordHash).toBeUndefined();
  });

  it('8. STAFF cannot create users', async () => {
    await staffAgent.post('/api/auth/login').send({ username: `${prefix}_staff`, password: staffPassword }).expect(201);
    await staffAgent.post('/api/users').send({ username: `${prefix}_forbidden`, firstName: 'No', lastName: 'Access', role: 'STAFF', password: staffPassword }).expect(403);
  });

  it('9. ADMIN can create a branch', async () => {
    const response = await adminAgent.post('/api/branches').send({ code: `${prefix}_BRANCH`.toUpperCase(), name: 'Sucursal E2E', address: 'Dirección de prueba' }).expect(201);
    branchId = response.body.id;
  });

  it('10. STAFF only sees assigned branches', async () => {
    await adminAgent.put(`/api/users/${staffId}/branches`).send({ branchIds: [branchId] }).expect(200);
    await adminAgent.post('/api/branches').send({ code: `${prefix}_OTHER`.toUpperCase(), name: 'Otra sucursal' }).expect(201);
    const response = await staffAgent.get('/api/branches').expect(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].id).toBe(branchId);
  });

  it('11-12. refresh rotates the token and rejects the previous token', async () => {
    const login = await request(app.getHttpServer()).post('/api/auth/login').send({ username: `${prefix}_staff`, password: staffPassword }).expect(201);
    const oldRefresh = (login.headers['set-cookie'] as unknown as string[]).find((cookie) => cookie.startsWith('rg_refresh='))!;
    const refreshed = await request(app.getHttpServer()).post('/api/auth/refresh').set('Cookie', oldRefresh).expect(201);
    expect(String(refreshed.headers['set-cookie'])).toContain('rg_refresh=');
    await request(app.getHttpServer()).post('/api/auth/refresh').set('Cookie', oldRefresh).expect(401);
  });

  it('13-14. logout revokes the session and subsequent refresh fails', async () => {
    const agent = request.agent(app.getHttpServer());
    const login = await agent.post('/api/auth/login').send({ username: `${prefix}_admin`, password: adminPassword }).expect(201);
    const refreshCookie = (login.headers['set-cookie'] as unknown as string[]).find((cookie) => cookie.startsWith('rg_refresh='))!;
    await agent.post('/api/auth/logout').expect(201);
    await request(app.getHttpServer()).post('/api/auth/refresh').set('Cookie', refreshCookie).expect(401);
  });
});
