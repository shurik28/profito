-- Revoke all from public and anon for the helper function
REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM anon;
REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM authenticated;

-- Ensure it's executable by service_role (standard for triggers)
GRANT EXECUTE ON FUNCTION public.update_updated_at_column() TO service_role;
