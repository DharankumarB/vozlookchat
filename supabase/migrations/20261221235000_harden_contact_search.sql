BEGIN;

CREATE OR REPLACE FUNCTION public.search_user_by_email(search_email text)
RETURNS TABLE(user_id uuid, full_name text, username text, match_type text)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  normalized_term text := lower(btrim(search_email));
  caller_id uuid := auth.uid();
  search_count integer;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '28000';
  END IF;

  IF normalized_term IS NULL
     OR length(normalized_term) < 3
     OR length(normalized_term) > 255 THEN
    RETURN;
  END IF;

  INSERT INTO public.search_rate_limits AS limits (user_id, search_count, window_start)
  VALUES (caller_id, 1, now())
  ON CONFLICT (user_id) DO UPDATE
  SET search_count = CASE
        WHEN limits.window_start < now() - interval '1 hour' THEN 1
        ELSE limits.search_count + 1
      END,
      window_start = CASE
        WHEN limits.window_start < now() - interval '1 hour' THEN now()
        ELSE limits.window_start
      END
  RETURNING limits.search_count INTO search_count;

  IF search_count > 20 THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please try again later.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN QUERY
  SELECT
    profile.user_id,
    profile.full_name,
    profile.username,
    CASE
      WHEN lower(profile.username) = normalized_term THEN 'username'
      ELSE 'email'
    END
  FROM public.profiles AS profile
  LEFT JOIN auth.users AS auth_user
    ON auth_user.id = profile.user_id
  WHERE profile.user_id <> caller_id
    AND (
      lower(profile.username) = normalized_term
      OR lower(auth_user.email) = normalized_term
    )
  ORDER BY CASE
    WHEN lower(profile.username) = normalized_term THEN 0
    ELSE 1
  END
  LIMIT 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_user_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_user_by_email(text) TO authenticated;

DROP POLICY IF EXISTS "Users can manage own rate limit" ON public.search_rate_limits;
REVOKE ALL ON TABLE public.search_rate_limits FROM anon, authenticated;

DROP POLICY IF EXISTS "Users can add contacts" ON public.contacts;
CREATE POLICY "Users can add contacts"
ON public.contacts
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND user_id <> contact_user_id
);

COMMIT;
