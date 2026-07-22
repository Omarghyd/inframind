import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ShieldCheck, Search, MessagesSquare, Fingerprint, CheckCircle2, Network,
} from "lucide-react";

const SECTIONS = [
  {
    icon: Search,
    title: "Identify knowledge at risk",
    body: "Understand which sites, assets and processes depend on a small number of experienced employees.",
  },
  {
    icon: MessagesSquare,
    title: "Interview experts intelligently",
    body: "Use structured AI conversations to uncover practical experience that is missing from formal documentation.",
  },
  {
    icon: Fingerprint,
    title: "Capture judgement, not just documents",
    body: "Preserve warning signs, exceptions, workarounds, decision logic and lessons from previous incidents.",
  },
  {
    icon: CheckCircle2,
    title: "Validate before use",
    body: "Ensure experts and managers review knowledge before it becomes available across the organisation.",
  },
  {
    icon: Network,
    title: "Make knowledge searchable",
    body: "Allow authorised employees to ask questions and receive answers linked to approved sources.",
  },
  {
    icon: ShieldCheck,
    title: "Protect operational continuity",
    body: "Reduce disruption when experienced employees retire, resign or move into new roles.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-border">
        <div className="container flex h-16 items-center justify-between">
          <span className="text-lg font-semibold tracking-tight text-primary">InfraMind</span>
          <nav className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Start a knowledge-capture programme</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b border-border bg-gradient-to-b from-secondary/60 to-background">
          <div className="container flex flex-col items-start gap-6 py-20">
            <span className="rounded-full border border-border bg-white px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Knowledge continuity for utilities
            </span>
            <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
              Preserve the knowledge your utility cannot afford to lose
            </h1>
            <p className="max-w-2xl text-lg text-muted-foreground">
              InfraMind uses AI-guided interviews to capture the operational judgement, engineering
              experience and asset knowledge held by your most experienced people.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" asChild>
                <Link href="/signup">Start a knowledge-capture programme</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/login?demo=1">Explore the demo</Link>
              </Button>
            </div>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Capture decades of engineering judgement, operational experience and asset knowledge
              before it leaves the organisation.
            </p>
          </div>
        </section>

        <section className="container py-16">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SECTIONS.map((s) => (
              <Card key={s.title}>
                <CardHeader>
                  <s.icon className="mb-2 h-6 w-6 text-primary" strokeWidth={1.75} />
                  <CardTitle>{s.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{s.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="border-t border-border bg-secondary/40">
          <div className="container flex flex-col items-center gap-4 py-16 text-center">
            <h2 className="text-2xl font-semibold tracking-tight">
              Built for water, wastewater, electricity, gas, district heating and energy infrastructure
            </h2>
            <p className="max-w-2xl text-muted-foreground">
              Purpose-built for organisations managing ageing assets, legacy systems, regulated
              operations and experienced workforces approaching retirement.
            </p>
            <Button size="lg" asChild>
              <Link href="/signup">Start a knowledge-capture programme</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="container flex h-16 items-center justify-between text-sm text-muted-foreground">
          <span>InfraMind — knowledge continuity for utilities</span>
          <Link href="/security" className="hover:text-foreground">Security &amp; governance</Link>
        </div>
      </footer>
    </div>
  );
}
