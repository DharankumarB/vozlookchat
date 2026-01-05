-- Drop existing function and recreate with username OR email search
DROP FUNCTION IF EXISTS public.search_user_by_email(text);

CREATE OR REPLACE FUNCTION public.search_user_by_email(search_email text)
RETURNS TABLE(user_id uuid, full_name text, username text)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  search_term text;
BEGIN
  -- Validate input
  search_term := lower(trim(search_email));
  
  IF search_term IS NULL OR length(search_term) < 1 THEN
    RETURN;
  END IF;
  
  -- Search by email OR username (case-insensitive)
  RETURN QUERY
  SELECT p.user_id, p.full_name, p.username
  FROM public.profiles p
  WHERE (lower(p.email) = search_term OR lower(p.username) = search_term)
  AND p.user_id != auth.uid()
  LIMIT 1;
END;
$$;