# Pawanda Sales Automation

Sales automation for Pawanda, an online store that sells second-hand shoes across Pakistan. The owner lists a product in Shopify by uploading photos and a rough description, and customers get answers about stock, sizes and prices on the website chat and on WhatsApp, read from the same Airtable product table.

## Live Demo

[style-submit.lovable.app](https://style-submit.lovable.app/)

- `/` is the listing upload form. Submitting it creates a real Shopify product, so please do not submit test data.
- `/chat` is the customer chat. Ask in Roman Urdu, Urdu or English, by typing or by voice.
- `/inbox` is the owner's WhatsApp inbox and needs the owner password.

## How it works

1. **Listing upload:** the owner fills in brand, size category, size, price and a rough description, then adds up to five photos labelled front, back, side, detail and lifestyle. The server route `/api/submit-listing` forwards the form to an n8n webhook with a shared secret header. The n8n workflow turns the photos and the rough description into a finished listing and creates the product in Shopify.
2. **Website chat:** `/api/chat` loads the available products from Airtable, asks Gemini 2.5 Flash for a short Roman Urdu answer and returns the catalog numbers of the shoes to show. The server attaches the real Airtable photos for those numbers, so the model never writes image links itself. Voice input and read aloud use the browser's speech features.
3. **WhatsApp assistant:** WhatsApp messages arrive at `/api/public/whatsapp/webhook`. Each delivery is checked for a valid signature and stored once in Postgres, then the assistant replies from the same product list. The owner can read every chat in `/inbox`, reply by hand and pause the assistant for one customer.
4. **n8n bridge:** `/api/whatsapp/send` and `/api/whatsapp/media` let n8n workflows send text, images, video and audio on WhatsApp and download incoming media. Both need the `x-tools-key` header.

## Tech Stack

- React 19, TanStack Start, Tailwind CSS, shadcn/ui
- Lovable Cloud (Supabase Postgres) for WhatsApp chats and messages
- n8n for the Shopify listing workflow
- Airtable for products and store settings
- Gemini 2.5 Flash through the Lovable AI gateway
- WhatsApp Business through the Lovable connector gateway
- Vitest for tests

## Getting Started

```bash
git clone https://github.com/Qasim00760/style-submit.git
cd style-submit
npm install
cp .env.example .env
npm run dev
npm test
```

Run the SQL files in `drizzle/migrations/` once on your Postgres database to create the WhatsApp tables.

## Environment Variables

| Name | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` | Database connection for the browser (public keys) |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Database connection for server routes |
| `N8N_WEBHOOK_URL` | n8n webhook that creates the Shopify listing |
| `N8N_WEBHOOK_SECRET` | Sent as `X-Webhook-Secret` so the webhook accepts only this app |
| `LOVABLE_API_KEY` | AI gateway and connector gateway |
| `AIRTABLE_API_KEY` | Airtable connection with the `Products` and `Settings` tables |
| `WHATSAPP_API_KEY` | WhatsApp Business connection and webhook signature check |
| `BRIDGE_SECRET` | Key for the n8n bridge routes and the inbox password |

## Project Structure

```
src/routes/index.tsx            listing upload form
src/routes/chat.tsx             customer chat page
src/routes/inbox.tsx            owner WhatsApp inbox
src/routes/api/                 server routes (listing, chat, WhatsApp)
src/lib/pawanda-chat.server.ts  chat logic and Airtable product lookup
src/lib/wa-bot.server.ts        WhatsApp replies and message storage
drizzle/migrations/             database tables
```
