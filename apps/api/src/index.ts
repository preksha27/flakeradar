import type { HealthResponse } from '@flakeradar/shared';

// Placeholder that proves the workspace link works; the server arrives in step 7.
const example: HealthResponse = { status: 'ok', checks: { postgres: 'up', redis: 'up' } };

console.log(example);
