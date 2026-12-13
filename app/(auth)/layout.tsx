// Auth pages use the readable body font. Cinzel (font-heading) is only for titles,
// because it has no lowercase letters and small text in it is hard to read.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen font-body bg-gradient-to-br from-background via-background-light to-background">
      {children}
    </div>
  );
}
