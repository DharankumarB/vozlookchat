-- Fix PUBLIC_DATA_EXPOSURE: Remove email column from profiles table
-- Email is already stored securely in auth.users and shouldn't be duplicated in public profiles
-- This prevents email harvesting through contact relationships

-- Drop the email column from profiles
ALTER TABLE public.profiles DROP COLUMN IF EXISTS email;

-- Update the handle_new_user trigger to not insert email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (
    new.id,
    new.raw_user_meta_data ->> 'full_name'
  );
  RETURN new;
END;
$$;

-- Also update search_user_by_email to only search by username since email is now private
-- Users can still be found by username for contact addition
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
  
  -- Search by username only (email is now private)
  -- This prevents email enumeration attacks
  RETURN QUERY
  SELECT p.user_id, p.full_name, p.username
  FROM public.profiles p
  WHERE lower(p.username) = search_term
  AND p.user_id != auth.uid()
  LIMIT 1;
END;
$$;