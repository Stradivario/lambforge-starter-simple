import { GUEST } from './guest';
import type { RolePermissions } from './index';

/**
 * SYSTEM: the scheduler lambda, proven by the service key (`x-service-key`
 * = SERVICE_KEY of the `environment` secret), never a person. It may run
 * the daily jobs and nothing else - no person's data.
 */
export const SYSTEM: RolePermissions = {
  ...GUEST,
  runDailyJobs: { mutation: { enabled: true } },
};
