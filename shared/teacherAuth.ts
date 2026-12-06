export const TEACHER_LOGIN_EMAILS = [
  'teacheralex.bluestate@eduai.com',
] as const;

const TEACHER_EMAIL_SET = new Set(TEACHER_LOGIN_EMAILS.map((e) => e.toLowerCase()));

export function isTeacherLoginEmail(email?: string | null): boolean {
  const normalized = String(email || '').trim().toLowerCase();
  return Boolean(normalized && TEACHER_EMAIL_SET.has(normalized));
}

export function normalizeTeacherCapableRole(rawRole?: any, email?: string | null): string {
  if (isTeacherLoginEmail(email)) return 'teacher';
  const val = String(rawRole || '').trim().toLowerCase();
  if (val === 'teacher' || val === 'educator' || val === 'faculty' || val === 'professor') {
    return val === 'educator' ? 'educator' : 'teacher';
  }
  return val;
}

export function isTeacherAccount(user?: any, profile?: any): boolean {
  const email = profile?.email || user?.email || user?.user_metadata?.email;
  if (isTeacherLoginEmail(email)) return true;
  const rawRole = String(profile?.role || user?.user_metadata?.role || '').trim().toLowerCase();
  return (
    rawRole === 'teacher' ||
    rawRole === 'educator' ||
    rawRole.includes('teach') ||
    rawRole.includes('educat') ||
    rawRole.includes('faculty')
  );
}
