const PLACEHOLDER = /^(secret|changeme|admin123|test|123456)$|change[-_ ]?(me|this|in)|replace[-_ ]?with|your[-_]|^dev[-_]/i;

const MIN_LENGTH: Record<string, number> = {
  JWT_SECRET: 32,
  JWT_REFRESH_SECRET: 32,
  ADMIN_PASSWORD: 8,
};

/** Names of the settings that are missing, too short, or still hold a value copied from an example file. */
export function findInsecureSecrets(get: (key: string) => string | undefined): string[] {
  return Object.entries(MIN_LENGTH)
    .filter(([key, minLength]) => {
      const value = get(key) ?? '';
      return value.length < minLength || PLACEHOLDER.test(value);
    })
    .map(([key]) => key);
}
