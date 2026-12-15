import { useAuth } from './AuthContext';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import type { DemoRole } from '../config/appNavigation';

type DemoRoleContextType = {
  role: DemoRole;
  setRole: (role: DemoRole) => void;
  clearRole: () => void;
  roleLabel: string;
  isRolePreview: boolean;
};

const ROLE_STORAGE_KEY = 'sevasetu-demo-role';

const roleLabels: Record<DemoRole, string> = {
  all: 'MVP Demo View',
  reporter: 'Reporter',
  volunteer: 'Volunteer',
  ngo: 'NGO Workspace',
};

const validRoles = new Set<DemoRole>(['all', 'reporter', 'volunteer', 'ngo']);

const DemoRoleContext = createContext<DemoRoleContextType | undefined>(undefined);

function readStoredRole(): DemoRole {
  if (typeof window === 'undefined') return 'all';
  const stored = window.localStorage.getItem(ROLE_STORAGE_KEY) as DemoRole | null;
  return stored && validRoles.has(stored) ? stored : 'all';
}

export function DemoRoleProvider({ children }: { children: ReactNode }) {
  const [preview, setRoleState] = useState<DemoRole>(() => readStoredRole());

  const { user, isDevMode } = useAuth();
  const role: DemoRole = isDevMode ? preview : user?.role === 'volunteer' ? 'volunteer'
    : ['ngo_staff', 'ngo_admin', 'admin'].includes(user?.role || '') ? 'ngo' : 'reporter';

  const setRole = (nextRole: DemoRole) => {
    setRoleState(nextRole);
  };

  const clearRole = () => {
    setRoleState('all');
  };

  useEffect(() => {
    if (!isDevMode || typeof window === 'undefined') return;

    if (role === 'all') {
      window.localStorage.removeItem(ROLE_STORAGE_KEY);
      return;
    }

    window.localStorage.setItem(ROLE_STORAGE_KEY, role);
  }, [role, isDevMode]);

  const value = useMemo<DemoRoleContextType>(
    () => ({
      role,
      setRole,
      clearRole,
      roleLabel: roleLabels[role],
      isRolePreview: isDevMode && role !== 'all',
    }),
    [role, isDevMode]
  );

  return <DemoRoleContext.Provider value={value}>{children}</DemoRoleContext.Provider>;
}

export function useDemoRole() {
  const context = useContext(DemoRoleContext);
  if (!context) {
    throw new Error('useDemoRole must be used within DemoRoleProvider');
  }
  return context;
}
