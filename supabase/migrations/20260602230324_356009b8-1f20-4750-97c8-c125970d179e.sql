-- Revoke execute from authenticated for the recurring expenses processor
REVOKE EXECUTE ON FUNCTION public.process_recurring_expenses(UUID) FROM authenticated;

-- Ensure it's executable by service role
GRANT EXECUTE ON FUNCTION public.process_recurring_expenses(UUID) TO service_role;
