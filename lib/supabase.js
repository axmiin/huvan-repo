import { createClient } from '@supabase/supabase-js';

const raw = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cqgbvuxjhjzqoehjlucz.supabase.co',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_rStHCQeh1yhz_Nr7keBpIQ_S3_Vl8Ao'
);

// Client-side safety net for view-only (viewer) accounts: every write is refused with a clear message.
// This is NOT a security boundary - the database must enforce the same rule with row level security
// (see docs/viewer-role.sql). Tables a viewer may still write: their own preferences and profile email.
let readOnly = false;
export const setReadOnly = (v) => { readOnly = !!v; };
export const READ_ONLY_MESSAGE = 'View-only account: you cannot make changes.';
const WRITES = ['insert', 'update', 'upsert', 'delete'];
const OPEN_TABLES = ['user_preferences', 'profiles'];

const blocked = () => {
  const result = { data: null, error: { message: READ_ONLY_MESSAGE } };
  const p = new Proxy(function () {}, {
    get: (_, k) => (k === 'then' ? (ok, fail) => Promise.resolve(result).then(ok, fail) : () => p),
    apply: () => p,
  });
  return p;
};

export const sb = new Proxy(raw, {
  get(target, prop) {
    if (prop === 'from') {
      return (table) => {
        const q = target.from(table);
        if (!readOnly || OPEN_TABLES.includes(table)) return q;
        return new Proxy(q, {
          get(qt, qp) {
            if (WRITES.includes(qp)) return () => blocked();
            const v = qt[qp];
            return typeof v === 'function' ? v.bind(qt) : v;
          },
        });
      };
    }
    if (prop === 'rpc') return (...a) => (readOnly ? blocked() : target.rpc(...a));
    const v = target[prop];
    return typeof v === 'function' ? v.bind(target) : v;
  },
});
