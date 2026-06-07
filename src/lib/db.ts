import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

let _sql: NeonQueryFunction<false, false> | null = null;

function getSql() {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL environment variable is required');
    _sql = neon(url);
  }
  return _sql;
}

// Tagged-template proxy so callers use sql`...` normally
export const sql: NeonQueryFunction<false, false> = new Proxy(
  function () {} as unknown as NeonQueryFunction<false, false>,
  {
    apply(_t, _this, args) {
      return (getSql() as unknown as (...a: unknown[]) => unknown)(...args);
    },
    get(_t, prop) {
      return (getSql() as unknown as Record<string | symbol, unknown>)[prop];
    },
  }
);
