// The whole API, inside the website's own Netlify project. Settings are in docs/SUPABASE_SETUP.md.
import { handle } from '../../backend/dist/serverless.js';

export default (request, context) => handle(request, context);

export const config = {
  path: '/api/v1/*',
  // Counted by Netlify across every copy of this function. The API adds its own, tighter limits.
  rateLimit: { windowLimit: 600, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
