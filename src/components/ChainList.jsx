import { Avatar, EmptyState, ErrorBanner, Skeleton } from './ui';

/**
 * A reporting line: the person at the top of the card, then their managers up to Super Admin.
 * `chain` comes from GET /me/chain or GET /users/{id}/chain (nearest manager first).
 */
export default function ChainList({ person, query }) {
  if (query.isPending) return <Skeleton rows={3} height={52} />;
  if (query.isError) return <ErrorBanner error={query.error} onRetry={query.refetch} />;

  const chain = query.data ?? [];
  return (
    <ol className="chain">
      {person && (
        <li className="self">
          <Avatar name={person.username} src={person.profile_picture_url} />
          <span><b>{person.username}</b><small>{person.role?.name ?? 'No role'}</small></span>
          <em>{person.isMe ? 'You' : 'Selected'}</em>
        </li>
      )}
      {chain.map((m, i) => (
        <li key={m.id}>
          <Avatar name={m.username} src={m.profile_picture_url} />
          <span><b>{m.username}</b><small>{m.role?.name ?? 'No role'} · {m.email}</small></span>
          <em>{i === 0 ? 'Reports to' : `Level ${m.role?.level ?? '—'}`}</em>
        </li>
      ))}
      {chain.length === 0 && (
        <li className="none"><EmptyState icon="shield" title="Top of the hierarchy">Nobody above this account.</EmptyState></li>
      )}
    </ol>
  );
}
