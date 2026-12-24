-- News for a creator when Stripe needs something more from them to keep paying out: salt has to
-- say so, because their accounts have no Stripe dashboard. Sent once a month at most.
alter type public.news_kind add value 'payoutNeeds';
