-- Drop existing function and recreate with explicit column aliasing to fix ambiguous reference
DROP FUNCTION IF EXISTS public.search_user_by_email(text);

CREATE OR REPLACE FUNCTION public.search_user_by_email(search_email text)
 RETURNS TABLE(user_id uuid, full_name text, username text, match_type text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  search_term text;
  rate_count INT;
  caller_id uuid;
  found_user_id uuid;
  found_match_type text;
BEGIN
  -- Get current user ID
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
  
  -- Validate and normalize input
  search_term := lower(trim(search_email));
  
  IF search_term IS NULL OR length(search_term) < 3 THEN
    RETURN;
  END IF;
  
  -- First, try to find by username
  SELECT p.user_id INTO found_user_id
  FROM public.profiles p
  WHERE lower(p.username) = search_term
    AND p.user_id != caller_id
  LIMIT 1;
  
  IF found_user_id IS NOT NULL THEN
    found_match_type := 'username';
  ELSE
    -- If not found by username, try email (using auth.users securely)
    SELECT au.id INTO found_user_id
    FROM auth.users au
    WHERE lower(au.email) = search_term
      AND au.id != caller_id
    LIMIT 1;
    
    IF found_user_id IS NOT NULL THEN
      found_match_type := 'email';
    END IF;
  END IF;
  
  -- If user found, return their profile info with match type (explicit aliasing)
  IF found_user_id IS NOT NULL THEN
    RETURN QUERY
    SELECT 
      p.user_id AS user_id, 
      p.full_name AS full_name, 
      p.username AS username, 
      found_match_type AS match_type
    FROM public.profiles p
    WHERE p.user_id = found_user_id
    LIMIT 1;
  END IF;
  
  RETURN;
END;
$function$;