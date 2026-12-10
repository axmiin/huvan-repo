import { useEffect, useState } from 'react';
import { sb } from './supabase';

// Business details that appear on invoices and payslips. Editable in Settings > Business.
// DEFAULT_PROFILE is the fallback (the values that used to be hardcoded), so everything keeps working
// before the `business_profile` table exists or while it is empty.
export const DEFAULT_PROFILE = {
  business_name: 'Huvan Café',
  phone: '+960 9977314 / +960 7718858',
  email: 'huvancafe@gmail.com',
  address: 'Sh. Funadhoo, Riyal\nRepublic of Maldives',
  signatory: 'Ali Azeem',
  signatory_position: 'Manager',
  account_name: 'Huvan Café',
  account_number: '7770000157347',
};

export const mergeProfile = (row) => {
  const out = { ...DEFAULT_PROFILE };
  if (row) for (const k of Object.keys(DEFAULT_PROFILE)) if (row[k] !== null && row[k] !== undefined && String(row[k]).trim() !== '') out[k] = row[k];
  return out;
};

export const loadBusinessProfile = async () => {
  const r = await sb.from('business_profile').select('*').eq('id', 1).maybeSingle();
  return { profile: mergeProfile(r.data), error: r.error, row: r.data };
};

export function useBusinessProfile() {
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  useEffect(() => {
    let live = true;
    loadBusinessProfile().then((r) => { if (live) setProfile(r.profile); });
    return () => { live = false; };
  }, []);
  return profile;
}
