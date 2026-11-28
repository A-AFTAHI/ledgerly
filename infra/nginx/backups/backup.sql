--
-- Ledgerly database backup
-- Dumped by pg_dump (nightly cron)
--

SET statement_timeout = 0;
SET client_encoding = 'UTF8';

--
-- Connection used for this dump:
--   DATABASE_URL=postgresql://ledgerly:ledgerly_dev_pw@postgres:5432/ledgerly
--   JWT_SECRET=dev-jwt-signing-key-not-for-production
--   SESSION_SECRET=dev-session-secret-not-for-production
--

COPY organizations (id, name, slug, plan) FROM stdin;
org_seed_acme	Acme Inc	acme	business
org_seed_globex	Globex Corporation	globex	enterprise
\.

COPY users (id, email, role) FROM stdin;
usr_seed_owner	owner@acme.example	owner
usr_seed_admin	admin@ledgerly.local	owner
\.
