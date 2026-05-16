export function defaultPathForRole(role) {
  const r = String(role || '').toLowerCase();
  if (r === 'doctor') return '/doctor';
  if (r === 'admin') return '/admin';
  if (r === 'patient') return '/dashboard';
  return '/dashboard';
}
