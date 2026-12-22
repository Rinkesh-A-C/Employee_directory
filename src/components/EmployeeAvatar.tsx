import { useEffect, useState } from 'react';
import { getInitials, isSafeAvatarUrl } from '../utils/directory';
import { getDepartmentStyle } from '../utils/departmentTheme';

interface EmployeeAvatarProps {
  name: string;
  department?: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function EmployeeAvatar({
  name,
  department = '',
  avatarUrl,
  size = 'md',
}: EmployeeAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [avatarUrl]);

  const sizeClasses =
    size === 'sm'
      ? 'h-9 w-9 text-xs'
      : size === 'lg'
        ? 'h-16 w-16 text-lg'
        : 'h-11 w-11 text-sm';

  const safeUrl = avatarUrl && isSafeAvatarUrl(avatarUrl) ? avatarUrl : '';

  if (safeUrl && !failed) {
    return (
      <img
        src={safeUrl}
        alt={`${name} portrait`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClasses} shrink-0 rounded-lg border border-slate-200 object-cover bg-slate-100`}
      />
    );
  }

  const tone = getDepartmentStyle(department).avatarTone;

  return (
    <div
      aria-hidden="true"
      className={`${sizeClasses} ${tone} shrink-0 rounded-lg border flex items-center justify-center font-semibold tracking-tight select-none`}
    >
      {getInitials(name)}
    </div>
  );
}
