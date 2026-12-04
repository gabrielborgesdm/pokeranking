import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import request from 'supertest';
import { createTestApp } from '../utils/test-app.util';
import { clearDatabase } from '../utils/test-db.util';
import {
  REGULAR_USER,
  ANOTHER_USER,
  ADMIN_USER,
  createUserData,
} from '../fixtures/user.fixture';
import { PIKACHU, CHARIZARD, BULBASAUR } from '../fixtures/pokemon.fixture';
import { createRankingData } from '../fixtures/ranking.fixture';
import { seedUsers, seedPokemon, seedRankings } from '../helpers/seed.helper';
import { loginUser } from '../helpers/auth.helper';
import { getInMemoryRedis } from '../mocks/in-memory-redis';
import { Logger } from '@nestjs/common';

// CacheService prefixes every key with NODE_ENV (see getFormattedCacheKey)
const USERS_LIST_CACHE_KEY = `${process.env.NODE_ENV} users:list:default`;

describe('Users (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /users (pagination, sorting, filtering)', () => {
    beforeEach(async () => {
      await clearDatabase(app);
    });

    it('should return empty data array when no active users exist', async () => {
      // Create an inactive user
      await seedUsers(app, [{ ...REGULAR_USER, isActive: false }]);
      const activeUser = await seedUsers(app, [ADMIN_USER]);

      const token = await loginUser(app, {
        identifier: ADMIN_USER.username,
        password: ADMIN_USER.password,
      });

      const response = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Only the admin user (active) should be returned
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].username).toBe(ADMIN_USER.username);
    });

    it('should return only active users', async () => {
      const activeUser1 = createUserData({
        email: 'active1@test.com',
        username: 'active_user1',
        isActive: true,
      });
      const activeUser2 = createUserData({
        email: 'active2@test.com',
        username: 'active_user2',
        isActive: true,
      });
      const inactiveUser = createUserData({
        email: 'inactive@test.com',
        username: 'inactive_user',
        isActive: false,
      });

      await seedUsers(app, [activeUser1, activeUser2, inactiveUser]);

      const token = await loginUser(app, {
        identifier: activeUser1.username,
        password: activeUser1.password,
      });

      const response = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      const usernames = response.body.data.map((u: any) => u.username);
      expect(usernames).toContain('active_user1');
      expect(usernames).toContain('active_user2');
      expect(usernames).not.toContain('inactive_user');
    });

    it('should return default pagination values (page=1, limit=20)', async () => {
      await seedUsers(app, [REGULAR_USER]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      const response = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.page).toBe(1);
      expect(response.body.limit).toBe(20);
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('data');
    });

    it('should support pagination (page, limit)', async () => {
      // Create 5 active users
      const users = Array.from({ length: 5 }, (_, i) =>
        createUserData({
          email: `user${i}@test.com`,
          username: `user_${i}`,
          isActive: true,
        }),
      );
      await seedUsers(app, users);

      const token = await loginUser(app, {
        identifier: users[0].username,
        password: users[0].password,
      });

      // Get page 1, limit 2
      const response = await request(app.getHttpServer())
        .get('/users?page=1&limit=2')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      expect(response.body.total).toBe(5);
      expect(response.body.page).toBe(1);
      expect(response.body.limit).toBe(2);
    });

    it('should support page 2', async () => {
      // Create 5 users
      const users = Array.from({ length: 5 }, (_, i) =>
        createUserData({
          email: `user${i}@test.com`,
          username: `user_${i}`,
          isActive: true,
        }),
      );
      await seedUsers(app, users);

      const token = await loginUser(app, {
        identifier: users[0].username,
        password: users[0].password,
      });

      // Get page 2, limit 2
      const response = await request(app.getHttpServer())
        .get('/users?page=2&limit=2')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      expect(response.body.page).toBe(2);
    });

    it('should sort by rankedPokemonCount descending by default', async () => {
      const lowRanker = createUserData({
        email: 'low@test.com',
        username: 'low_ranker',
        isActive: true,
      });
      const highRanker = createUserData({
        email: 'high@test.com',
        username: 'high_ranker',
        isActive: true,
      });
      const users = await seedUsers(app, [lowRanker, highRanker]);

      // Update rankedPokemonCount directly
      const connection = app.get(getConnectionToken());
      await connection
        .collection('users')
        .updateOne({ _id: users[0]._id }, { $set: { rankedPokemonCount: 5 } });
      await connection
        .collection('users')
        .updateOne({ _id: users[1]._id }, { $set: { rankedPokemonCount: 50 } });

      const token = await loginUser(app, {
        identifier: lowRanker.username,
        password: lowRanker.password,
      });

      const response = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // High ranker should be first (desc order)
      expect(response.body.data[0].username).toBe('high_ranker');
      expect(response.body.data[0].rankedPokemonCount).toBe(50);
      expect(response.body.data[1].username).toBe('low_ranker');
      expect(response.body.data[1].rankedPokemonCount).toBe(5);
    });

    it('should sort by username ascending', async () => {
      await seedUsers(app, [
        createUserData({
          email: 'zebra@test.com',
          username: 'zebra_user',
          isActive: true,
        }),
        createUserData({
          email: 'alpha@test.com',
          username: 'alpha_user',
          isActive: true,
        }),
      ]);

      const token = await loginUser(app, {
        identifier: 'alpha_user',
        password: 'test123456',
      });

      const response = await request(app.getHttpServer())
        .get('/users?sortBy=username&order=asc')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data[0].username).toBe('alpha_user');
      expect(response.body.data[1].username).toBe('zebra_user');
    });

    it('should sort by username descending', async () => {
      await seedUsers(app, [
        createUserData({
          email: 'zebra@test.com',
          username: 'zebra_user',
          isActive: true,
        }),
        createUserData({
          email: 'alpha@test.com',
          username: 'alpha_user',
          isActive: true,
        }),
      ]);

      const token = await loginUser(app, {
        identifier: 'alpha_user',
        password: 'test123456',
      });

      const response = await request(app.getHttpServer())
        .get('/users?sortBy=username&order=desc')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data[0].username).toBe('zebra_user');
      expect(response.body.data[1].username).toBe('alpha_user');
    });

    it('should sort by createdAt ascending', async () => {
      // Create users with explicit timestamps
      const connection = app.get(getConnectionToken());

      const users = [
        createUserData({
          email: 'first@test.com',
          username: 'first_user',
          isActive: true,
        }),
        createUserData({
          email: 'second@test.com',
          username: 'second_user',
          isActive: true,
        }),
      ];

      const seeded = await seedUsers(app, users);

      // Update timestamps to ensure order
      await connection
        .collection('users')
        .updateOne(
          { _id: seeded[0]._id },
          { $set: { createdAt: new Date('2024-01-01') } },
        );
      await connection
        .collection('users')
        .updateOne(
          { _id: seeded[1]._id },
          { $set: { createdAt: new Date('2024-06-01') } },
        );

      const token = await loginUser(app, {
        identifier: users[0].username,
        password: users[0].password,
      });

      const response = await request(app.getHttpServer())
        .get('/users?sortBy=createdAt&order=asc')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data[0].username).toBe('first_user');
      expect(response.body.data[1].username).toBe('second_user');
    });

    it('should sort by createdAt descending', async () => {
      const connection = app.get(getConnectionToken());

      const users = [
        createUserData({
          email: 'first@test.com',
          username: 'first_user',
          isActive: true,
        }),
        createUserData({
          email: 'second@test.com',
          username: 'second_user',
          isActive: true,
        }),
      ];

      const seeded = await seedUsers(app, users);

      await connection
        .collection('users')
        .updateOne(
          { _id: seeded[0]._id },
          { $set: { createdAt: new Date('2024-01-01') } },
        );
      await connection
        .collection('users')
        .updateOne(
          { _id: seeded[1]._id },
          { $set: { createdAt: new Date('2024-06-01') } },
        );

      const token = await loginUser(app, {
        identifier: users[0].username,
        password: users[0].password,
      });

      const response = await request(app.getHttpServer())
        .get('/users?sortBy=createdAt&order=desc')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data[0].username).toBe('second_user');
      expect(response.body.data[1].username).toBe('first_user');
    });

    it('should filter by username (partial match, case-insensitive)', async () => {
      await seedUsers(app, [
        createUserData({
          email: 'john@test.com',
          username: 'john_doe',
          isActive: true,
        }),
        createUserData({
          email: 'jane@test.com',
          username: 'jane_smith',
          isActive: true,
        }),
        createUserData({
          email: 'johnny@test.com',
          username: 'johnny_cash',
          isActive: true,
        }),
      ]);

      const token = await loginUser(app, {
        identifier: 'john_doe',
        password: 'test123456',
      });

      const response = await request(app.getHttpServer())
        .get('/users?username=john')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      const usernames = response.body.data.map((u: any) => u.username);
      expect(usernames).toContain('john_doe');
      expect(usernames).toContain('johnny_cash');
      expect(usernames).not.toContain('jane_smith');
    });

    it('should filter by username case-insensitively', async () => {
      await seedUsers(app, [
        createUserData({
          email: 'john@test.com',
          username: 'John_Doe',
          isActive: true,
        }),
      ]);

      const token = await loginUser(app, {
        identifier: 'John_Doe',
        password: 'test123456',
      });

      const response = await request(app.getHttpServer())
        .get('/users?username=JOHN')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].username).toBe('John_Doe');
    });

    it('should return correct pagination metadata (total, page, limit)', async () => {
      const users = Array.from({ length: 7 }, (_, i) =>
        createUserData({
          email: `user${i}@test.com`,
          username: `user_${i}`,
          isActive: true,
        }),
      );
      await seedUsers(app, users);

      const token = await loginUser(app, {
        identifier: users[0].username,
        password: users[0].password,
      });

      const response = await request(app.getHttpServer())
        .get('/users?page=2&limit=3')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.total).toBe(7);
      expect(response.body.page).toBe(2);
      expect(response.body.limit).toBe(3);
      expect(response.body.data).toHaveLength(3);
    });

    it('should include rankedPokemonCount in response', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);

      // Update rankedPokemonCount
      const connection = app.get(getConnectionToken());
      await connection
        .collection('users')
        .updateOne({ _id: users[0]._id }, { $set: { rankedPokemonCount: 42 } });

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      const response = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data[0]).toHaveProperty('rankedPokemonCount', 42);
    });

    it('should allow unauthenticated access (public endpoint)', async () => {
      await seedUsers(app, [REGULAR_USER]);
      const response = await request(app.getHttpServer())
        .get('/users')
        .expect(200);
      expect(response.body).toHaveProperty('data');
    });
  });

  describe('GET /users - Cache behavior', () => {
    beforeEach(async () => {
      await clearDatabase(app);
    });

    it('should cache the first page with default parameters', async () => {
      await seedUsers(app, [REGULAR_USER]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // First request - should populate cache
      await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Check that cache was populated
      const redis = getInMemoryRedis();
      const cached = await redis.get(USERS_LIST_CACHE_KEY);
      expect(cached).not.toBeNull();
      expect(cached).toHaveProperty('users');
      expect(cached).toHaveProperty('total');
    });

    it('should return cached data on subsequent requests with default params', async () => {
      const users = await seedUsers(app, [REGULAR_USER, ANOTHER_USER]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // First request - populates cache
      const firstResponse = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(firstResponse.body.data).toHaveLength(2);

      // Add a new user directly to database (bypassing service)
      const connection = app.get(getConnectionToken());
      await connection.collection('users').insertOne({
        email: 'new@test.com',
        username: 'new_user',
        password: 'hashed',
        isActive: true,
        rankedPokemonCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Second request - should return cached data (still 2 users)
      const secondResponse = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Should still return 2 users from cache
      expect(secondResponse.body.data).toHaveLength(2);
    });

    it('should not cache non-default queries (with filters)', async () => {
      await seedUsers(app, [REGULAR_USER]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // Request with username filter - should NOT cache
      await request(app.getHttpServer())
        .get('/users?username=regular')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Check that default cache key was not populated
      const redis = getInMemoryRedis();
      const cached = await redis.get(USERS_LIST_CACHE_KEY);
      expect(cached).toBeNull();
    });

    it('should not cache non-default queries (with pagination)', async () => {
      await seedUsers(app, [REGULAR_USER]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // Request with page 2 - should NOT cache
      await request(app.getHttpServer())
        .get('/users?page=2')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const redis = getInMemoryRedis();
      const cached = await redis.get(USERS_LIST_CACHE_KEY);
      expect(cached).toBeNull();
    });

    it('should not cache non-default queries (with different sort)', async () => {
      await seedUsers(app, [REGULAR_USER]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // Request with different sortBy - should NOT cache
      await request(app.getHttpServer())
        .get('/users?sortBy=username')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const redis = getInMemoryRedis();
      const cached = await redis.get(USERS_LIST_CACHE_KEY);
      expect(cached).toBeNull();
    });

    it('should invalidate cache when rankedPokemonCount is updated', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);
      const pokemon = await seedPokemon(app, [PIKACHU, CHARIZARD, BULBASAUR]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // First request - populates cache
      await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Verify cache is populated
      const redis = getInMemoryRedis();
      let cached = await redis.get(USERS_LIST_CACHE_KEY);
      expect(cached).not.toBeNull();

      // Create a ranking (should invalidate cache)
      await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'My Ranking',
          pokemon: pokemon.map((p) => p._id.toString()),
        })
        .expect(201);

      // Cache should be invalidated
      cached = await redis.get(USERS_LIST_CACHE_KEY);
      expect(cached).toBeNull();
    });
  });

  describe('GET /users - cache invalidation on ranking changes', () => {
    beforeEach(async () => {
      await clearDatabase(app);
    });

    async function setup() {
      await seedUsers(app, [REGULAR_USER]);
      const pokemon = await seedPokemon(app, [PIKACHU, CHARIZARD, BULBASAUR]);
      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });
      const created = await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'My Ranking', pokemon: [pokemon[0]._id.toString()] })
        .expect(201);
      // Populate the cache after the create so only the next change can clear it
      await request(app.getHttpServer()).get('/users').expect(200);
      expect(await getInMemoryRedis().get(USERS_LIST_CACHE_KEY)).not.toBeNull();
      return { pokemon, token, rankingId: created.body._id as string };
    }

    it('should invalidate the cache when an update changes the pokemon count', async () => {
      const { pokemon, token, rankingId } = await setup();

      await request(app.getHttpServer())
        .patch(`/rankings/${rankingId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ pokemon: pokemon.map((p) => p._id.toString()) })
        .expect(200);

      expect(await getInMemoryRedis().get(USERS_LIST_CACHE_KEY)).toBeNull();
      const list = await request(app.getHttpServer()).get('/users').expect(200);
      expect(list.body.data[0].rankedPokemonCount).toBe(3);
    });

    it('should invalidate the cache when a ranking is deleted', async () => {
      const { token, rankingId } = await setup();

      await request(app.getHttpServer())
        .delete(`/rankings/${rankingId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(204);

      expect(await getInMemoryRedis().get(USERS_LIST_CACHE_KEY)).toBeNull();
      const list = await request(app.getHttpServer()).get('/users').expect(200);
      expect(list.body.data[0].rankedPokemonCount).toBe(0);
    });

    it('should keep the cache when the pokemon count does not change', async () => {
      const { pokemon, token, rankingId } = await setup();

      await request(app.getHttpServer())
        .patch(`/rankings/${rankingId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Renamed', pokemon: [pokemon[1]._id.toString()] })
        .expect(200);

      expect(await getInMemoryRedis().get(USERS_LIST_CACHE_KEY)).not.toBeNull();
    });
  });

  describe('GET /users/:id', () => {
    beforeEach(async () => {
      await clearDatabase(app);
    });

    async function seedUserWithRanking(extra = {}) {
      const users = await seedUsers(app, [
        REGULAR_USER,
        ANOTHER_USER,
        ADMIN_USER,
      ]);
      const pokemon = await seedPokemon(app, [PIKACHU, CHARIZARD]);
      await seedRankings(
        app,
        [
          createRankingData({
            title: 'My Ranking',
            pokemon: pokemon.map((p) => p._id.toString()),
            ...extra,
          }),
        ],
        users[0]._id.toString(),
      );
      return { users, pokemon };
    }

    it('should return the same summary as /auth/profile to the user themselves', async () => {
      const { users } = await seedUserWithRanking();
      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      const profile = await request(app.getHttpServer())
        .get('/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      const response = await request(app.getHttpServer())
        .get(`/users/${users[0]._id.toString()}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toEqual(profile.body);
      expect(response.body.email).toBe(REGULAR_USER.email);
      expect(response.body).toHaveProperty('likedRankings');
      expect(response.body.rankings).toHaveLength(1);
      expect(response.body.rankings[0]).toMatchObject({
        title: 'My Ranking',
        pokemonCount: 2,
        image: PIKACHU.image,
        user: { username: REGULAR_USER.username },
      });
      expect(response.body.rankings[0]).not.toHaveProperty('pokemon');
    });

    it('should return the full summary to an admin viewing another user', async () => {
      const { users } = await seedUserWithRanking();
      const token = await loginUser(app, {
        identifier: ADMIN_USER.username,
        password: ADMIN_USER.password,
      });

      const response = await request(app.getHttpServer())
        .get(`/users/${users[0]._id.toString()}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.email).toBe(REGULAR_USER.email);
      expect(response.body).toHaveProperty('likedRankings');
      expect(response.body.rankings[0]).toMatchObject({
        pokemonCount: 2,
        image: PIKACHU.image,
      });
      expect(response.body.rankings[0]).not.toHaveProperty('pokemon');
    });

    it.each([
      ['anonymous', null],
      ['another user', ANOTHER_USER],
    ])('should return a public summary to %s', async (_label, viewer) => {
      const { users } = await seedUserWithRanking();
      const req = request(app.getHttpServer()).get(
        `/users/${users[0]._id.toString()}`,
      );
      if (viewer) {
        const token = await loginUser(app, {
          identifier: viewer.username,
          password: viewer.password,
        });
        req.set('Authorization', `Bearer ${token}`);
      }

      const response = await req.expect(200);

      expect(response.body).toMatchObject({
        _id: users[0]._id.toString(),
        username: REGULAR_USER.username,
        rankedPokemonCount: 0,
      });
      expect(response.body.rankings).toHaveLength(1);
      expect(response.body.rankings[0]).toMatchObject({
        title: 'My Ranking',
        pokemonCount: 2,
        image: PIKACHU.image,
      });
      for (const key of ['email', 'role', 'isActive', 'likedRankings']) {
        expect(response.body).not.toHaveProperty(key);
      }
      for (const key of ['pokemon', 'likedBy']) {
        expect(response.body.rankings[0]).not.toHaveProperty(key);
      }
    });

    describe('unverified users', () => {
      const INACTIVE_USER = createUserData({
        email: 'inactive@test.com',
        username: 'inactive_user',
        password: 'inactive123456',
        isActive: false,
      });

      it('should respond 404 to anonymous and other users', async () => {
        const users = await seedUsers(app, [ANOTHER_USER, INACTIVE_USER]);
        const id = users[1]._id.toString();

        const anonymous = await request(app.getHttpServer())
          .get(`/users/${id}`)
          .expect(404);
        expect(anonymous.body.message).toBeDefined();

        const token = await loginUser(app, {
          identifier: ANOTHER_USER.username,
          password: ANOTHER_USER.password,
        });
        await request(app.getHttpServer())
          .get(`/users/${id}`)
          .set('Authorization', `Bearer ${token}`)
          .expect(404);
      });

      it('should still be visible to an admin', async () => {
        const users = await seedUsers(app, [ADMIN_USER, INACTIVE_USER]);
        const token = await loginUser(app, {
          identifier: ADMIN_USER.username,
          password: ADMIN_USER.password,
        });

        const response = await request(app.getHttpServer())
          .get(`/users/${users[1]._id.toString()}`)
          .set('Authorization', `Bearer ${token}`)
          .expect(200);
        expect(response.body.username).toBe(INACTIVE_USER.username);
      });
    });

    it('should respond 404 (not 500) for a malformed id', async () => {
      await request(app.getHttpServer())
        .get('/users/not-an-object-id')
        .expect(404);
    });
  });

  describe('PATCH /users/:id', () => {
    beforeEach(async () => {
      await clearDatabase(app);
    });

    it('should return the same summary as /auth/profile', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);
      const pokemon = await seedPokemon(app, [PIKACHU, CHARIZARD]);
      await seedRankings(
        app,
        [createRankingData({ pokemon: pokemon.map((p) => p._id.toString()) })],
        users[0]._id.toString(),
      );
      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      const response = await request(app.getHttpServer())
        .patch(`/users/${users[0]._id.toString()}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ profilePic: 'https://example.com/new.png' })
        .expect(200);
      const profile = await request(app.getHttpServer())
        .get('/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.profilePic).toBe('https://example.com/new.png');
      expect(response.body.rankings[0]).toMatchObject({
        pokemonCount: 2,
        image: PIKACHU.image,
      });
      expect(response.body).toEqual(profile.body);
    });

    it('should log the old and new username', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);
      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });
      const logSpy = jest.spyOn(Logger.prototype, 'log');

      try {
        await request(app.getHttpServer())
          .patch(`/users/${users[0]._id.toString()}`)
          .set('Authorization', `Bearer ${token}`)
          .send({ username: 'renamed_user' })
          .expect(200);

        expect(logSpy).toHaveBeenCalledWith(
          `User updated: ${REGULAR_USER.username} -> renamed_user`,
        );
      } finally {
        logSpy.mockRestore();
      }
    });
  });

  describe('rankedPokemonCount updates', () => {
    beforeEach(async () => {
      await clearDatabase(app);
    });

    it('should update rankedPokemonCount when creating a ranking', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);
      const pokemon = await seedPokemon(app, [PIKACHU, CHARIZARD, BULBASAUR]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // Verify initial count is 0
      let userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(0);

      // Create a ranking with 3 pokemon
      await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'My Ranking',
          pokemon: pokemon.map((p) => p._id.toString()),
        })
        .expect(201);

      // Verify count is updated to 3
      userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(3);
    });

    it('should update rankedPokemonCount when updating a ranking with more pokemon', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);
      const pokemon = await seedPokemon(app, [PIKACHU, CHARIZARD, BULBASAUR]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // Create a ranking with 1 pokemon
      const rankingResponse = await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'My Ranking',
          pokemon: [pokemon[0]._id.toString()],
        })
        .expect(201);

      // Verify count is 1
      let userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(1);

      // Update ranking with 3 pokemon
      await request(app.getHttpServer())
        .patch(`/rankings/${rankingResponse.body._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          pokemon: pokemon.map((p) => p._id.toString()),
        })
        .expect(200);

      // Verify count is updated to 3
      userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(3);
    });

    it('should update rankedPokemonCount when deleting a ranking', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);
      const pokemon = await seedPokemon(app, [PIKACHU, CHARIZARD, BULBASAUR]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // Create first ranking with 3 pokemon
      const ranking1Response = await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Big Ranking',
          pokemon: pokemon.map((p) => p._id.toString()),
        })
        .expect(201);

      // Create second ranking with 1 pokemon
      await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Small Ranking',
          pokemon: [pokemon[0]._id.toString()],
        })
        .expect(201);

      // Verify count is 4 (sum of both: 3 + 1)
      let userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(4);

      // Delete the big ranking
      await request(app.getHttpServer())
        .delete(`/rankings/${ranking1Response.body._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(204);

      // Verify count is now 1 (only small ranking remains)
      userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(1);
    });

    it('should set rankedPokemonCount to 0 when all rankings are deleted', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);
      const pokemon = await seedPokemon(app, [PIKACHU]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // Create a ranking
      const rankingResponse = await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'My Ranking',
          pokemon: [pokemon[0]._id.toString()],
        })
        .expect(201);

      // Verify count is 1
      let userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(1);

      // Delete the ranking
      await request(app.getHttpServer())
        .delete(`/rankings/${rankingResponse.body._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(204);

      // Verify count is now 0
      userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(0);
    });

    it('should not update rankedPokemonCount when updating ranking without changing pokemon count', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);
      const pokemon = await seedPokemon(app, [PIKACHU, CHARIZARD]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // Create a ranking with 2 pokemon
      const rankingResponse = await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'My Ranking',
          pokemon: pokemon.map((p) => p._id.toString()),
        })
        .expect(201);

      // Update ranking title only (no pokemon change)
      await request(app.getHttpServer())
        .patch(`/rankings/${rankingResponse.body._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Updated Title',
        })
        .expect(200);

      // Verify count is still 2
      const userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(2);
    });

    it('should sum the count across multiple rankings', async () => {
      const users = await seedUsers(app, [REGULAR_USER]);
      const pokemon = await seedPokemon(app, [PIKACHU, CHARIZARD, BULBASAUR]);

      const token = await loginUser(app, {
        identifier: REGULAR_USER.username,
        password: REGULAR_USER.password,
      });

      // Create first ranking with 1 pokemon
      await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Small Ranking',
          pokemon: [pokemon[0]._id.toString()],
        })
        .expect(201);

      // Verify count is 1
      let userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(1);

      // Create second ranking with 3 pokemon
      await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Big Ranking',
          pokemon: pokemon.map((p) => p._id.toString()),
        })
        .expect(201);

      // Verify count is now 4 (sum: 1 + 3)
      userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(4);

      // Create third ranking with 2 pokemon
      await request(app.getHttpServer())
        .post('/rankings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Medium Ranking',
          pokemon: [pokemon[0]._id.toString(), pokemon[1]._id.toString()],
        })
        .expect(201);

      // Verify count is now 6 (sum: 1 + 3 + 2)
      userResponse = await request(app.getHttpServer())
        .get(`/users/${users[0]._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(userResponse.body.rankedPokemonCount).toBe(6);
    });
  });
});
