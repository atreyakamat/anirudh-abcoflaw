// Builds the API and the website for Netlify. On the published site, once Supabase is connected, it also brings the
// tables up to date first. Previews never touch the database.
import { execSync } from 'node:child_process';

const run = (command, env = process.env) => {
  console.log(`\n> ${command}`);
  execSync(command, { stdio: 'inherit', env });
};

run('npm run prisma:generate -w backend');
run('npm run build -w backend');
run('npm run build -w frontend');

const { fillHostedSettings, missingSettings } = await import('../backend/dist/common/config/hosted-settings.js');
const missing = missingSettings(process.env);
if (process.env.CONTEXT !== 'production') console.log('\nThis is a preview, so the database is left alone.');
else if (missing.length > 0) console.log(`\nSupabase is not connected, so there are no tables to update. Still to set: ${missing.join(', ')}.`);
else {
  const settings = { ...process.env };
  fillHostedSettings(settings);
  // Last, so a website that does not build changes nothing. If this fails, the previous version stays up.
  run('npm run prisma:migrate -w backend', settings);
}
