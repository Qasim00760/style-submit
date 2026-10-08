import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Pawanda" },
      {
        name: "description",
        content:
          "How Pawanda, a shoe store in Karak, Khyber Pakhtunkhwa, Pakistan, collects and uses your WhatsApp messages, shoe preferences and order details.",
      },
      { property: "og:title", content: "Privacy Policy — Pawanda" },
      {
        property: "og:description",
        content:
          "How Pawanda collects and uses your WhatsApp messages, shoe preferences and order details.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <header className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Privacy Policy</h1>
          <p className="mt-2 text-muted-foreground">
            How we handle your information at Pawanda.
          </p>
        </header>

        <div className="space-y-8 rounded-xl border border-border bg-card p-6 shadow-sm">
          <Section title="Who we are">
            <p>
              Pawanda is a shoe store located in Karak, Khyber Pakhtunkhwa, Pakistan. We sell shoes
              and answer customer questions through a WhatsApp AI sales assistant.
            </p>
            <p className="mt-2">
              Contact:{" "}
              <a href="tel:+923305350857" className="text-primary underline underline-offset-2">
                +92 330 5350857
              </a>
            </p>
          </Section>

          <Section title="What we collect">
            <ul className="list-disc space-y-1 pl-5">
              <li>Your WhatsApp phone number and profile name.</li>
              <li>Messages you send us — text, voice notes and images.</li>
              <li>Shoe preferences you mention, such as gender and size.</li>
              <li>
                Order details you give us, such as your name, delivery address, city and contact
                number.
              </li>
            </ul>
          </Section>

          <Section title="How we use it">
            <ul className="list-disc space-y-1 pl-5">
              <li>To answer your questions about our shoes.</li>
              <li>To show you shoes that are available.</li>
              <li>To process your orders and deliveries.</li>
              <li>To improve our customer service.</li>
            </ul>
            <p className="mt-2">
              Voice notes are transcribed automatically so we can understand them.
            </p>
          </Section>

          <Section title="Service providers">
            <p>
              Your data is processed through Meta WhatsApp Business Platform, our automation server
              (n8n), Airtable (database) and an AI language model provider, only to provide this
              service.
            </p>
          </Section>

          <Section title="We do not sell personal data">
            <p>We never sell your personal data to anyone.</p>
          </Section>

          <Section title="Retention">
            <p>
              We keep your information only as long as needed for your orders and customer service,
              then delete it.
            </p>
          </Section>

          <Section title="Your rights">
            <p>
              You can ask us to see or delete your data at any time by messaging us on WhatsApp or
              calling the number above. To request deletion, see our{" "}
              <Link
                to="/data-deletion"
                className="text-primary underline underline-offset-2"
              >
                data deletion instructions
              </Link>
              .
            </p>
          </Section>

          <Section title="Last updated">
            <p>October 2026</p>
          </Section>
        </div>

        <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground hover:underline">
            Home
          </Link>
          <Link to="/privacy" className="hover:text-foreground hover:underline">
            Privacy Policy
          </Link>
          <Link to="/data-deletion" className="hover:text-foreground hover:underline">
            Data Deletion
          </Link>
        </footer>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold text-foreground">{title}</h2>
      <div className="text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}
