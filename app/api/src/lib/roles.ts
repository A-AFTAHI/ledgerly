export type RoleName = 'owner' | 'admin' | 'accountant' | 'employee';

export const ROLE_RANK: Record<RoleName, number> = {
  employee: 1,
  accountant: 2,
  admin: 3,
  owner: 4,
};

export function atLeast(role: string, min: RoleName): boolean {
  const r = ROLE_RANK[role as RoleName] ?? 0;
  return r >= ROLE_RANK[min];
}
