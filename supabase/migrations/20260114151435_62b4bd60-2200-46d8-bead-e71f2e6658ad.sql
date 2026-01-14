-- Fix the search_user_by_email function to resolve ambiguous column reference
CREATE OR REPLACE FUNCTION public.search_user_by_email(search_email text)
RETURNS TABLE(user_id uuid, full_name text, username text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  search_term text;
  rate_count INT;
  caller_id uuid;
BEGIN
  -- Get current user ID (renamed to avoid ambiguity)
  caller_id := auth.uid();
  
  -- Must be authenticated
  IF caller_id IS NULL THEN
    RETURN;
  END IF;
  
  -- Check rate limit (20 searches per hour)
  SELECT COALESCE(srl.search_count, 0) INTO rate_count
  FROM public.search_rate_limits srl
  WHERE srl.user_id = caller_id 
    AND srl.window_start > now() - interval '1 hour';
  
  IF rate_count >= 20 THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please try again later.';
  END IF;
  
  -- Update rate limit counter
  INSERT INTO public.search_rate_limits (user_id, search_count, window_start)
  VALUES (caller_id, 1, now())
  ON CONFLICT (user_id) DO UPDATE 
  SET search_count = CASE 
    WHEN public.search_rate_limits.window_start < now() - interval '1 hour' 
    THEN 1 
    ELSE public.search_rate_limits.search_count + 1 
  END,
  window_start = CASE 
    WHEN public.search_rate_limits.window_start < now() - interval '1 hour' 
    THEN now() 
    ELSE public.search_rate_limits.window_start 
  END;
  
  -- Validate input
  search_term := lower(trim(search_email));
  
  IF search_term IS NULL OR length(search_term) < 3 THEN
    RETURN;
  END IF;
  
  -- Search by username only (email is now private)
  -- This prevents email enumeration attacks
  RETURN QUERY
  SELECT p.user_id, p.full_name, p.username
  FROM public.profiles p
  WHERE lower(p.username) = search_term
  AND p.user_id != caller_id
  LIMIT 1;
END;
$$;