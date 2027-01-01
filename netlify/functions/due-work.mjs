// Sends reminders that are due. Netlify runs it on the published site only, never on previews.
import { runDueWork } from '../../backend/dist/serverless.js';

export default () => runDueWork();

export const config = { schedule: '*/15 * * * *' };
