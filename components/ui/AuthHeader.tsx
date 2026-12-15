import Image from 'next/image';
import Link from 'next/link';

/** Top of the sign-in, join and reset pages: the logo, the page's title, one short line. */
export function AuthHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <Link href="/" className="inline-flex items-center gap-2.5">
        <Image src="/logo.png" alt="" width={32} height={32} unoptimized priority />
        <span className="text-[15px] font-medium tracking-tight">Parlay of Princes</span>
      </Link>
      <h1 className="mt-8 text-2xl font-medium tracking-tight">{title}</h1>
      <p className="mt-1.5 text-sm text-dim">{subtitle}</p>
    </div>
  );
}
