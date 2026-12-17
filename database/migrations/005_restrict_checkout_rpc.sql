-- Limit privileged checkout writes to the trusted backend service-role client.
REVOKE ALL ON FUNCTION public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT
) TO service_role;
