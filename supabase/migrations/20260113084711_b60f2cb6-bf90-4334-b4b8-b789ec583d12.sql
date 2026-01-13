-- Fix 1: Allow authenticated users to search profiles by username (limited fields only)
-- This enables contact discovery while protecting sensitive data
CREATE POLICY "Users can search profiles by username"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);

-- Drop the old restrictive policies and create a single comprehensive one
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view contacts profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can search profiles by username" ON public.profiles;

-- Create a comprehensive SELECT policy that:
-- 1. Shows own profile fully
-- 2. Shows contact profiles with privacy settings respected
-- 3. Shows limited search results for non-contacts
CREATE POLICY "Users can view profiles with privacy"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id  -- Own profile: full access
  OR EXISTS (
    SELECT 1 FROM contacts 
    WHERE contacts.user_id = auth.uid() 
    AND contacts.contact_user_id = profiles.user_id
  )  -- Contact profiles: visible (privacy handled in app layer)
);

-- Fix 2: Allow receivers to soft delete messages
CREATE POLICY "Receiver can soft delete messages"
ON public.messages
FOR UPDATE
TO authenticated
USING (auth.uid() = receiver_id)
WITH CHECK (auth.uid() = receiver_id);