import { startTestDatabase } from './utils/test-db.util';

export default async function globalSetup() {
  console.log('\nStarting test database...');

  const uri = await startTestDatabase();
  process.env.MONGODB_TEST_URI = uri;

  // Set test-specific environment variables
  process.env.JWT_SECRET = 'test-secret-key';
  process.env.JWT_EXPIRATION = '1h';
  process.env.NODE_ENV = 'test';

  // Required by environment validation (the app itself uses MONGODB_TEST_URI)
  process.env.MONGODB_URI = uri;
  process.env.FRONTEND_URL = 'http://localhost:3000';

  // Activate the Resend provider; the `resend` client is mocked in jest.setup.ts
  process.env.EMAIL_PROVIDERS = 'resend';
  process.env.RESEND_API_KEY = 'test-resend-key';
  process.env.RESEND_FROM_EMAIL = 'noreply@test.com';

  // Enable cache with mock Upstash credentials for in-memory Redis
  process.env.CACHE_DISABLED = 'false';
  process.env.UPSTASH_REDIS_URL = 'http://localhost:6379';
  process.env.UPSTASH_REDIS_TOKEN = 'test-token';

  console.log('Test database started successfully\n');
}
