/**
 * The King Lock mark: a flat padlock drawn after the one in the logo.
 * It is the app's signature detail, so use it for the King Lock and nothing else.
 */
export function PadlockMark({
  size = 16,
  className,
  title = 'King Lock'
}: {
  size?: number | undefined;
  className?: string | undefined;
  title?: string | undefined;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      role="img"
      aria-label={title}
      className={className}
    >
      {/* shackle */}
      <path
        d="M5 7.25V5a3 3 0 0 1 6 0v2.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* body with a keyhole cut out, rounded "shoulders" like the logo's lock */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3.5 7.25c0-.6.4-1 1-1h7c.6 0 1 .4 1 1v4.75a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 12V7.25ZM8 8.75a1.1 1.1 0 0 0-.55 2.05V12a.55.55 0 0 0 1.1 0v-1.2A1.1 1.1 0 0 0 8 8.75Z"
        fill="currentColor"
      />
    </svg>
  );
}
