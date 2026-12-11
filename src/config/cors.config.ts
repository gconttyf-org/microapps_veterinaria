import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface.js';

export interface CorsConfigSummary {
  options: CorsOptions;
  description: string;
}

const DEFAULT_METHODS = ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'];
const DEFAULT_ALLOWED_HEADERS = ['Content-Type', 'Authorization', 'Accept'];

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

/**
 * Builds NestJS CORS options from CORS_ORIGINS and NODE_ENV.
 *
 * - Comma-separated origins (e.g. "https://app.example.com,http://localhost:5173"):
 *   strictly allows those origins with credentials enabled.
 * - "*": allows all origins without credentials (Fetch/CORS compliant).
 * - Unset in development/test: reflects the request origin for local convenience.
 * - Unset in production: disables cross-origin access until explicitly configured.
 */
export function buildCorsOptions(
  rawOrigins: string | undefined,
  nodeEnv: string,
): CorsConfigSummary {
  const parsedOrigins = (rawOrigins ?? '')
    .split(',')
    .map(normalizeOrigin)
    .filter((entry) => entry.length > 0);

  if (parsedOrigins.includes('*')) {
    return {
      options: {
        origin: '*',
        methods: DEFAULT_METHODS,
        allowedHeaders: DEFAULT_ALLOWED_HEADERS,
        credentials: false,
      },
      description: 'wildcard (*)',
    };
  }

  if (parsedOrigins.length > 0) {
    const allowedSet = new Set(parsedOrigins);
    return {
      options: {
        origin: (
          requestOrigin: string | undefined,
          callback: (err: Error | null, allow?: boolean) => void,
        ): void => {
          // Allow non-browser clients (Postman, curl, server-to-server) without an Origin header
          if (!requestOrigin) {
            callback(null, true);
            return;
          }
          callback(null, allowedSet.has(normalizeOrigin(requestOrigin)));
        },
        methods: DEFAULT_METHODS,
        allowedHeaders: DEFAULT_ALLOWED_HEADERS,
        credentials: true,
      },
      description: `allowed origins: ${parsedOrigins.join(', ')}`,
    };
  }

  if (nodeEnv === 'production') {
    return {
      options: {
        origin: false,
        methods: DEFAULT_METHODS,
        allowedHeaders: DEFAULT_ALLOWED_HEADERS,
      },
      description: 'disabled (CORS_ORIGINS not set in production)',
    };
  }

  return {
    options: {
      origin: true,
      methods: DEFAULT_METHODS,
      allowedHeaders: DEFAULT_ALLOWED_HEADERS,
      credentials: true,
    },
    description: 'all origins reflected (development default)',
  };
}
