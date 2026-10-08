import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/data-deletion")({
  head: () => ({
    meta: [
      { title: "Data Deletion Instructions — Pawanda" },
      {
        name: "description",
        content:
          "How to ask Pawanda to delete your WhatsApp conversation history and personal details. Message DELETE MY DATA on WhatsApp or call +92 330 5350857.",
      },
      { property: "og:title", content: "Data Deletion Instructions — Pawanda" },
      {
        property: "og:description",
        content:
          "Message DELETE MY DATA to our WhatsApp number or call +92 330 5350857 and we delete your data within 30 days.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DataDeletionPage,
});

function DataDeletionPage() {
  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <header className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Data Deletion Instructions
          </h1>
          <p className="mt-2 text-muted-foreground">
            How to have your Pawanda data removed.
          </p>
        </header>

        <div className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-sm">
          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">
              How to request deletion
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              To delete your data, send the message below to our WhatsApp number, or contact us by
              phone:
            </p>
            <div className="mt-3 rounded-md border border-border bg-background p-4">
              <p className="text-sm font-medium text-foreground">
                Message:{" "}
                <span className="font-mono text-foreground">DELETE MY DATA</span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                WhatsApp:{" "}
                <a
                  href="https://wa.me/923305350857"
                  className="text-primary underline underline-offset-2"
                >
                  +92 330 5350857
                </a>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Phone:{" "}
                <a
                  href="tel:+923305350857"
                  className="text-primary underline underline-offset-2"
                >
                  +92 330 5350857
                </a>
              </p>
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">What we delete</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Once we receive your request, we delete your conversation history and your personal
              details — your name, delivery address, city, contact number and any shoe preferences
              you shared with us.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">How long it takes</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We complete the deletion within 30 days of your request and confirm it to you on
              WhatsApp.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">
              Questions about your data
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              You can also ask us what data we hold about you at any time using the same WhatsApp
              number or phone number. See our{" "}
              <Link to="/privacy" className="text-primary underline underline-offset-2">
                privacy policy
              </Link>{" "}
              for the full details.
            </p>
          </section>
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
