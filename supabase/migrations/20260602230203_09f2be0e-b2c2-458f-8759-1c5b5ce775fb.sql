-- Revoke execute from public role for the helper function
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM public;

-- Ensure it's executable by service_role (which handles triggers)
GRANT EXECUTE ON FUNCTION public.update_updated_at_column() TO service_role;
