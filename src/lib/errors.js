/**
 * Helpers for Laravel error responses.
 * Validation errors are 422: { message, errors: { field: [msg, ...] } }
 * Other errors: { message }
 */

export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return null;
  const res = error.response;
  // No response: a network failure (axios), or an Error thrown in our own code with a readable message
  if (!res) return error.isAxiosError ? 'Cannot reach the server. Check that the backend is running.' : error.message || fallback;
  if (res.status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (res.status === 403) return res.data?.message && res.data.message !== 'This action is unauthorized.'
    ? res.data.message
    : 'You do not have permission to do this.';
  // For 422 prefer the first field message: Laravel's top message adds "(and 1 more error)"
  const fields = res.data?.errors;
  if (fields) {
    const first = Object.values(fields)[0];
    if (first?.[0]) return first[0];
  }
  return res.data?.message || fallback;
}

/** { field: 'first message' } for a 422, else {}. Nested keys like "user_ids.0" are kept as is. */
export function fieldErrors(error) {
  const errors = error?.response?.data?.errors;
  if (!errors) return {};
  return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v[0]]));
}
