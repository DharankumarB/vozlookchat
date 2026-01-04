-- Fix 1: Restrict profile visibility to own profile + contacts only
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;

-- Users can view their own profile
CREATE POLICY "Users can view own profile" 
ON public.profiles 
FOR SELECT 
TO authenticated
USING (auth.uid() = user_id);

-- Users can view their contacts' profiles
CREATE POLICY "Users can view contacts profiles"
ON public.profiles 
FOR SELECT 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.contacts
    WHERE contacts.user_id = auth.uid()
    AND contacts.contact_user_id = profiles.user_id
  )
);

-- Create a SECURITY DEFINER function for searching users by email
-- This allows AddContactDialog to find users without exposing all profiles
CREATE OR REPLACE FUNCTION public.search_user_by_email(search_email text)
RETURNS TABLE(user_id uuid, full_name text, username text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Validate input
  IF search_email IS NULL OR length(trim(search_email)) < 3 THEN
    RETURN;
  END IF;
  
  -- Only return limited profile info for exact email match
  RETURN QUERY
  SELECT p.user_id, p.full_name, p.username
  FROM public.profiles p
  WHERE lower(p.email) = lower(trim(search_email))
  AND p.user_id != auth.uid()
  LIMIT 1;
END;
$$;

-- Fix 2: Add foreign key constraints to messages table
-- First clean up any potential orphaned records
DELETE FROM public.messages
WHERE sender_id NOT IN (SELECT id FROM auth.users)
   OR receiver_id NOT IN (SELECT id FROM auth.users);

-- Add foreign key constraint for sender_id with CASCADE delete
ALTER TABLE public.messages
ADD CONSTRAINT fk_messages_sender 
  FOREIGN KEY (sender_id) 
  REFERENCES auth.users(id) 
  ON DELETE CASCADE;

-- Add foreign key constraint for receiver_id with CASCADE delete
ALTER TABLE public.messages
ADD CONSTRAINT fk_messages_receiver
  FOREIGN KEY (receiver_id) 
  REFERENCES auth.users(id) 
  ON DELETE CASCADE;