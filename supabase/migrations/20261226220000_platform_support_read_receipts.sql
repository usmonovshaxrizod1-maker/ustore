-- Yangi chat: xabar qarshi tomonda ochilganda "o'qildi" (✓✓) belgilanadi.
alter table public.platform_support_ticket_messages
  add column if not exists read_at timestamptz;
