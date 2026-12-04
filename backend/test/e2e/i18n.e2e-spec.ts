import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../utils/test-app.util';
import { clearDatabase } from '../utils/test-db.util';
import {
  REGULAR_USER,
  ANOTHER_USER,
  ADMIN_USER,
} from '../fixtures/user.fixture';
import { PIKACHU } from '../fixtures/pokemon.fixture';
import { seedUsers, seedPokemon } from '../helpers/seed.helper';
import { loginUser } from '../helpers/auth.helper';
import { TK } from '../../src/i18n/constants/translation-keys';

/**
 * The backend does NOT translate error messages: translation happens in the
 * frontend (see commit "move translations to front-end due to vercel serverless
 * limitation"). Every translatable error is returned as an i18n key (plus
 * interpolation args) that the client resolves with its own locale files.
 */
describe('I18n error keys (e2e)', () => {
  let app: INestApplication;
  const MISSING_ID = '507f1f77bcf86cd799439011';

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await clearDatabase(app);
  });

  describe('Authentication Errors', () => {
    it('should return the invalid credentials key', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'nonexistent', password: 'wrongpassword' })
        .expect(401);

      expect(response.body.key).toBe(TK.AUTH.INVALID_CREDENTIALS);
      expect(response.body.message).toBe(TK.AUTH.INVALID_CREDENTIALS);
    });

    it('should return the email not verified key', async () => {
      await seedUsers(app, [{ ...REGULAR_USER, isActive: false }]);

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          identifier: REGULAR_USER.username,
          password: REGULAR_USER.password,
        })
        .expect(401);

      expect(response.body.key).toBe(TK.AUTH.EMAIL_NOT_VERIFIED);
      expect(response.body.message).toBe(TK.AUTH.EMAIL_NOT_VERIFIED);
    });
  });

  describe('User Errors', () => {
    it('should return the user not found key with the id arg', async () => {
      await seedUsers(app, [ADMIN_USER]);
      const token = await loginUser(app, {
        identifier: ADMIN_USER.username,
        password: ADMIN_USER.password,
      });

      const response = await request(app.getHttpServer())
        .get(`/users/${MISSING_ID}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(response.body.key).toBe(TK.USERS.NOT_FOUND);
      expect(response.body.message).toBe(TK.USERS.NOT_FOUND);
      expect(response.body.args).toEqual({ id: MISSING_ID });
    });

    it('should return the email exists key with the email arg', async () => {
      await seedUsers(app, [REGULAR_USER, ADMIN_USER]);

      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: REGULAR_USER.email,
          username: 'newuser',
          password: 'password123',
        })
        .expect(409);

      expect(response.body.key).toBe(TK.USERS.EMAIL_EXISTS);
      expect(response.body.message).toBe(TK.USERS.EMAIL_EXISTS);
    });

    it('should return the cannot update others key', async () => {
      const users = await seedUsers(app, [REGULAR_USER, ANOTHER_USER]);
      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      const response = await request(app.getHttpServer())
        .patch(`/users/${users[1]._id.toString()}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ username: 'hackedusername' })
        .expect(403);

      expect(response.body.key).toBe(TK.USERS.CANNOT_UPDATE_OTHERS);
      expect(response.body.message).toBe(TK.USERS.CANNOT_UPDATE_OTHERS);
    });
  });

  describe('Pokemon Errors', () => {
    it('should return the pokemon not found key with the id arg', async () => {
      await seedUsers(app, [ADMIN_USER]);
      const token = await loginUser(app, {
        identifier: ADMIN_USER.username,
        password: ADMIN_USER.password,
      });

      const response = await request(app.getHttpServer())
        .get(`/pokemon/${MISSING_ID}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(response.body.key).toBe(TK.POKEMON.NOT_FOUND);
      expect(response.body.message).toBe(TK.POKEMON.NOT_FOUND);
      expect(response.body.args).toEqual({ id: MISSING_ID });
    });

    it('should return the duplicate name key with the name arg', async () => {
      await seedUsers(app, [ADMIN_USER]);
      await seedPokemon(app, [PIKACHU]);
      const token = await loginUser(app, {
        identifier: ADMIN_USER.username,
        password: ADMIN_USER.password,
      });

      const response = await request(app.getHttpServer())
        .post('/pokemon')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: PIKACHU.name, image: 'another-pikachu.png' })
        .expect(409);

      expect(response.body.key).toBe(TK.POKEMON.NAME_EXISTS);
      expect(response.body.message).toBe(TK.POKEMON.NAME_EXISTS);
      expect(response.body.args).toEqual({ name: PIKACHU.name });
    });
  });

  describe('Ranking Errors', () => {
    it('should return the ranking not found key with the id arg', async () => {
      await seedUsers(app, [REGULAR_USER]);
      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      const response = await request(app.getHttpServer())
        .patch(`/rankings/${MISSING_ID}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Updated Title' })
        .expect(404);

      expect(response.body.key).toBe(TK.RANKINGS.NOT_FOUND);
      expect(response.body.message).toBe(TK.RANKINGS.NOT_FOUND);
      expect(response.body.args).toEqual({ id: MISSING_ID });
    });
  });

  describe('Box Errors', () => {
    it('should return the box not found key with the id arg', async () => {
      await seedUsers(app, [REGULAR_USER]);
      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      const response = await request(app.getHttpServer())
        .get(`/boxes/${MISSING_ID}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(response.body.key).toBe(TK.BOXES.NOT_FOUND);
      expect(response.body.message).toBe(TK.BOXES.NOT_FOUND);
      expect(response.body.args).toEqual({ id: MISSING_ID });
    });
  });

  describe('Language independence', () => {
    const login = () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'nonexistent', password: 'wrongpassword' });

    it.each([
      [
        'Accept-Language: pt-BR',
        (r: request.Test) => r.set('Accept-Language', 'pt-BR'),
      ],
      [
        'Accept-Language: pt',
        (r: request.Test) => r.set('Accept-Language', 'pt'),
      ],
      [
        'Accept-Language with quality values',
        (r: request.Test) =>
          r.set('Accept-Language', 'fr-FR, pt-BR;q=0.9, en;q=0.8'),
      ],
      [
        'unsupported Accept-Language',
        (r: request.Test) => r.set('Accept-Language', 'fr-FR'),
      ],
    ])(
      'should return the same key regardless of %s',
      async (_label, applyLang) => {
        const response = await applyLang(login()).expect(401);

        expect(response.body.key).toBe(TK.AUTH.INVALID_CREDENTIALS);
        expect(response.body.message).toBe(TK.AUTH.INVALID_CREDENTIALS);
      },
    );

    it('should return the same key regardless of the ?lang query parameter', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login?lang=pt-BR')
        .send({ identifier: 'nonexistent', password: 'wrongpassword' })
        .expect(401);

      expect(response.body.key).toBe(TK.AUTH.INVALID_CREDENTIALS);
      expect(response.body.message).toBe(TK.AUTH.INVALID_CREDENTIALS);
    });
  });
});
