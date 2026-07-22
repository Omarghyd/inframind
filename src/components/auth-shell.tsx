import Link from "next/link";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-secondary/30">
      <div className="container flex h-16 items-center">
        <Link href="/" className="text-lg font-semibold tracking-tight text-primary">InfraMind</Link>
      </div>
      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
