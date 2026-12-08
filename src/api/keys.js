/**
 * All TanStack Query keys in one place, so invalidation is consistent.
 * Invalidating a prefix (e.g. keys.users.all) refetches everything under it.
 */
export const keys = {
  me: (type) => ['me', type],
  permissions: ['permissions'],
  myChain: ['me', 'chain'],
  users: {
    all: ['users'],
    page: (page) => ['users', 'page', page],
    everyone: ['users', 'everyone'],
    chain: (id) => ['users', 'chain', id],
    permissions: (id) => ['users', 'permissions', id],
  },
  roles: {
    all: ['roles'],
  },
  leads: {
    personalLoan: ['leads', 'personal-loan'],
  },
};
