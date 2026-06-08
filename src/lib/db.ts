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

// Tagged-template proxy so callers use sql`...` normally.
// Methods (e.g. sql.transaction) are bound to the underlying instance so `this`
// is correct when Neon internally invokes them.
export const sql: NeonQueryFunction<false, false> = new Proxy(
  function () {} as unknown as NeonQueryFunction<false, false>,
  {
    apply(_t, _this, args) {
      return (getSql() as unknown as (...a: unknown[]) => unknown)(...args);
    },
    get(_t, prop) {
      const underlying = getSql() as unknown as Record<string | symbol, unknown>;
      const val = underlying[prop];
      if (typeof val === 'function') {
        return (val as (...a: unknown[]) => unknown).bind(underlying);
      }
      return val;
    },
  }
);
