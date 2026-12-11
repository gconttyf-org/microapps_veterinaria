import { buildCorsOptions } from './cors.config.js';

type OriginCallback = (
  requestOrigin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
) => void;

function evaluateOrigin(
  originFn: OriginCallback,
  origin: string | undefined,
): Promise<boolean | undefined> {
  return new Promise((resolve, reject) => {
    originFn(origin, (err, allow) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(allow);
    });
  });
}

describe('buildCorsOptions', () => {
  it('allows configured origins (normalizing whitespace and trailing slashes) and rejects others', async () => {
    const result = buildCorsOptions(
      ' http://localhost:5173/ , https://app.veterinaria.com/ ',
      'production',
    );

    expect(result.options.credentials).toBe(true);
    expect(result.options.allowedHeaders).toContain('Authorization');
    expect(result.options.methods).toContain('OPTIONS');
    expect(typeof result.options.origin).toBe('function');

    const originFn = result.options.origin as OriginCallback;
    expect(await evaluateOrigin(originFn, 'http://localhost:5173')).toBe(true);
    expect(await evaluateOrigin(originFn, 'https://app.veterinaria.com')).toBe(
      true,
    );
    expect(await evaluateOrigin(originFn, 'https://evil.example.com')).toBe(
      false,
    );
    // Non-browser clients without Origin header (e.g., Postman, curl)
    expect(await evaluateOrigin(originFn, undefined)).toBe(true);
  });

  it('supports wildcard (*) without credentials', () => {
    const result = buildCorsOptions('*', 'production');

    expect(result.options.origin).toBe('*');
    expect(result.options.credentials).toBe(false);
    expect(result.description).toBe('wildcard (*)');
  });

  it('reflects origins by default in development when CORS_ORIGINS is unset', () => {
    const result = buildCorsOptions(undefined, 'development');

    expect(result.options.origin).toBe(true);
    expect(result.options.credentials).toBe(true);
  });

  it('disables cross-origin access in production when CORS_ORIGINS is unset', () => {
    const result = buildCorsOptions(undefined, 'production');

    expect(result.options.origin).toBe(false);
  });
});
