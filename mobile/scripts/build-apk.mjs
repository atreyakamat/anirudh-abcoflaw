/**
 * Builds an installable APK.
 *   npm run apk:debug                       (asks for the server address on first launch)
 *   DEFAULT_SERVER_URL=https://app.example.com npm run apk:debug   (prefills that address)
 *   APP_URL=https://app.example.com npm run apk:debug              (pins the app to one server)
 *   APP_URL=... KEYSTORE=... KEYSTORE_PASSWORD=... KEY_ALIAS=... npm run apk:release
 * Requires JDK 21 (JAVA_HOME) and the Android SDK (ANDROID_HOME, default ~/Android/Sdk).
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const android = join(root, 'android');
const variant = process.argv[2] === 'release' ? 'release' : 'debug';
const sdk = process.env.ANDROID_HOME ?? join(homedir(), 'Android', 'Sdk');

if (!existsSync(sdk)) {
  console.error(`Android SDK not found at ${sdk}. Set ANDROID_HOME.`);
  process.exit(1);
}
if (variant === 'release' && !(process.env.KEYSTORE && process.env.KEYSTORE_PASSWORD && process.env.KEY_ALIAS)) {
  console.error('Release builds need KEYSTORE, KEYSTORE_PASSWORD and KEY_ALIAS (never commit the keystore).');
  process.exit(1);
}

const env = { ...process.env, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk, APK_VARIANT: variant };
const run = (cmd, args, cwd = root) => {
  const result = spawnSync(cmd, args, { cwd, env, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

writeFileSync(join(android, 'local.properties'), `sdk.dir=${sdk}\n`);
// Optional: prefill the server address on the first-launch screen (the user can still change it).
writeFileSync(join(root, 'www', 'config.js'), `window.__DEFAULT_SERVER_URL__ = ${JSON.stringify(process.env.DEFAULT_SERVER_URL ?? '')};\n`);
run('npx', ['cap', 'sync', 'android']);
run('./gradlew', [variant === 'release' ? 'assembleRelease' : 'assembleDebug', '--no-daemon'], android);

const outDir = join(root, 'dist');
mkdirSync(outDir, { recursive: true });
const apkDir = join(android, 'app', 'build', 'outputs', 'apk', variant);
const target = join(outDir, `ab-co-legal-${variant}.apk`);

if (variant === 'debug') {
  copyFileSync(join(apkDir, 'app-debug.apk'), target);
} else {
  // Gradle emits an unsigned release APK; align then sign it with the supplied keystore.
  const tools = join(sdk, 'build-tools', '35.0.0');
  const aligned = join(outDir, 'aligned.apk');
  run(join(tools, 'zipalign'), ['-f', '-p', '4', join(apkDir, 'app-release-unsigned.apk'), aligned]);
  run(join(tools, 'apksigner'), [
    'sign', '--ks', process.env.KEYSTORE, '--ks-key-alias', process.env.KEY_ALIAS,
    '--ks-pass', 'env:KEYSTORE_PASSWORD', '--out', target, aligned,
  ]);
}
console.log(`\n✓ ${target}`);
