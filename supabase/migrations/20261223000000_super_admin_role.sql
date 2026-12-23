-- A new enum value cannot be used in the transaction that adds it, so it gets
-- its own file. The next migration uses it.
alter type public.user_role add value if not exists 'super_admin';
