/**
 * Test setup - load env for tests
 */
import 'dotenv/config';

// Bypass external services in tests
process.env.DISPUTE_FEE_BYPASS = '1';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret-do-not-use-in-production';
