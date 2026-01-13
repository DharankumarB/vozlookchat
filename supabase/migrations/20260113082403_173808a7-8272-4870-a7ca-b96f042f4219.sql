-- Create rate limiting table for search function
CREATE TABLE IF NOT EXISTS public.search_rate_limits (
  user_id UUID PRIMARY KEY,
  search_count INT DEFAULT 0,
  window_start TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.search_rate_limits ENABLE ROW LEVEL SECURITY;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_search_rate_limits_window ON public.search_rate_limits(user_id, window_start);

-- RLS policy - users can only see/modify their own rate limit record
CREATE POLICY "Users can manage own rate limit"
ON public.search_rate_limits
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Update the search function with rate limiting (20 searches per hour)
CREATE OR REPLACE FUNCTION public.search_user_by_email(search_email text)
RETURNS TABLE(user_id uuid, full_name text, username text)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  search_term text;
  rate_count INT;
  current_user_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  -- Must be authenticated
  IF current_user_id IS NULL THEN
    RETURN;
  END IF;
  
  -- Check rate limit (20 searches per hour)
  SELECT COALESCE(srl.search_count, 0) INTO rate_count
  FROM search_rate_limits srl
  WHERE srl.user_id = current_user_id 
    AND srl.window_start > now() - interval '1 hour';
  
  IF rate_count >= 20 THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please try again later.';
  END IF;
  
  -- Update rate limit counter
  INSERT INTO search_rate_limits (user_id, search_count, window_start)
  VALUES (current_user_id, 1, now())
  ON CONFLICT (user_id) DO UPDATE 
  SET search_count = CASE 
    WHEN search_rate_limits.window_start < now() - interval '1 hour' 
    THEN 1 
    ELSE search_rate_limits.search_count + 1 
  END,
  window_start = CASE 
    WHEN search_rate_limits.window_start < now() - interval '1 hour' 
    THEN now() 
    ELSE search_rate_limits.window_start 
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
  AND p.user_id != current_user_id
  LIMIT 1;
END;
$$;