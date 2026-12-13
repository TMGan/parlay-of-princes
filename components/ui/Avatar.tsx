import Image from 'next/image';

const SIZE = {
  sm: { cls: 'w-7 h-7 text-[11px]', px: 28 },
  md: { cls: 'w-9 h-9 text-xs', px: 36 },
  lg: { cls: 'w-12 h-12 text-sm', px: 48 },
  xl: { cls: 'w-16 h-16 text-lg', px: 64 },
};

/** Profile photo, or the first two letters of the username on a quiet surface. */
export function Avatar({
  username,
  size = 'md',
  imageUrl,
  className = '',
}: {
  username: string;
  size?: keyof typeof SIZE;
  imageUrl?: string | null;
  className?: string;
}) {
  const { cls, px } = SIZE[size];

  if (imageUrl) {
    return (
      <div className={`${cls} rounded-full overflow-hidden flex-shrink-0 border border-line ${className}`}>
        <Image
          src={imageUrl}
          alt={username}
          width={px}
          height={px}
          className="w-full h-full object-cover"
          unoptimized={imageUrl.startsWith('data:')}
        />
      </div>
    );
  }

  const initials = (username || '?').slice(0, 2).toUpperCase();
  return (
    <div
      aria-hidden="true"
      className={`${cls} ${className} rounded-full flex items-center justify-center flex-shrink-0 bg-raised-strong border border-line font-medium text-soft`}
    >
      {initials}
    </div>
  );
}
