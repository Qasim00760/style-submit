CREATE TABLE public.wa_chats (
  phone text PRIMARY KEY,
  name text,
  ai_paused boolean NOT NULL DEFAULT false,
  last_message text,
  last_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.wa_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL,
  direction text NOT NULL,
  body text NOT NULL,
  wa_message_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wa_messages_phone_idx ON public.wa_messages (phone, created_at);
GRANT ALL ON public.wa_chats TO service_role;
GRANT ALL ON public.wa_messages TO service_role;
ALTER TABLE public.wa_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wa_messages ENABLE ROW LEVEL SECURITY;