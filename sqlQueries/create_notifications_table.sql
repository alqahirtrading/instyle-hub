-- Create notifications table
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),

  -- Who sent it and who should receive it
  sent_by uuid not null references auth.users(id) on delete cascade,
  sent_to uuid not null references auth.users(id) on delete cascade,

  -- What we send
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,

  -- Optional fields
  image_url text null,
  screen_name text null,

  -- Delivery/read status
  delivered_at timestamptz null,
  read boolean not null default false,
  read_at timestamptz null,

  -- Timestamps
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helpful indexes
create index if not exists idx_notifications_sent_to on public.notifications(sent_to, created_at desc);
create index if not exists idx_notifications_read on public.notifications(sent_to, read, created_at desc);
create index if not exists idx_notifications_screen_name on public.notifications(screen_name);
create index if not exists idx_notifications_created_at on public.notifications(created_at desc);

-- Trigger to maintain updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_notifications_set_updated_at on public.notifications;
create trigger trg_notifications_set_updated_at
before update on public.notifications
for each row execute procedure public.set_updated_at();

-- Row Level Security
alter table public.notifications enable row level security;

-- Policies:
-- 1) Recipients and senders can view the row
create policy "notifications_select_own"
on public.notifications
for select
using (
  sent_to = auth.uid() or sent_by = auth.uid()
);

-- 2) Only the authenticated sender can insert
create policy "notifications_insert_by_sender"
on public.notifications
for insert
with check (
  sent_by = auth.uid()
);

-- 3) Recipient can mark as read (and generally update their own received rows)
create policy "notifications_update_by_recipient"
on public.notifications
for update
using (sent_to = auth.uid())
with check (sent_to = auth.uid());

-- (Optional) If you also want the sender to be able to update what they sent, add:
-- create policy "notifications_update_by_sender"
-- on public.notifications
-- for update
-- using (sent_by = auth.uid())
-- with check (sent_by = auth.uid());