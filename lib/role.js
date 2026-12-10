'use client';
import { createContext, useContext } from 'react';

// The signed-in user's role ('owner' | 'staff' | 'viewer'), provided by Shell.
export const RoleContext = createContext(null);
export const useRole = () => useContext(RoleContext);

// Pages a staff account may open (paths as returned by usePathname with trailingSlash).
export const STAFF_PATHS = ['/', '/sales/', '/expenses/'];
export const canOpen = (role, path) => {
  if (role !== 'staff') return true;
  const p = path.endsWith('/') ? path : path + '/';
  return STAFF_PATHS.includes(p);
};
