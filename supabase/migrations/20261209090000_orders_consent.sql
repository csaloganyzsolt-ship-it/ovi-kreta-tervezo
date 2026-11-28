-- Rendelésenkénti hozzájárulás-rögzítés (ÁSZF elfogadás, elállási jogról való lemondás) + megőrzési takarítás jogosultsága.
-- Idempotens: többször is futtatható.

alter table public.orders add column if not exists terms_accepted_at timestamptz;
alter table public.orders add column if not exists digital_waiver_accepted_at timestamptz;
alter table public.orders add column if not exists consent_version text;

-- A retentionService törli a 90 napnál régebbi rendszernaplót és a 14 hónapnál régebbi analitikai eseményeket.
grant delete on public.system_logs to service_role;
grant delete on public.analytics_events to service_role;
