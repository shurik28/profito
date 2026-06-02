-- Revoke execute from public for the recurring expenses processor
REVOKE EXECUTE ON FUNCTION public.process_recurring_expenses(UUID) FROM public;

-- Grant to authenticated users and service role
GRANT EXECUTE ON FUNCTION public.process_recurring_expenses(UUID) TO authenticated, service_role;
