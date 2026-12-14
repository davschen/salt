-- Server functions use the secret key (role service_role) to act on any row: linking uploaded
-- videos, Stripe webhooks, payouts, account deletion. This project did not give service_role the
-- usual rights on its tables, so those calls were refused (PostgREST 42501). Grant them, and make
-- tables added later get them too.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
