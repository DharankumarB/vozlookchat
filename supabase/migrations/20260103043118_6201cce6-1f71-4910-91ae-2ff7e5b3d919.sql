-- Add username and online status to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS username text UNIQUE,
ADD COLUMN IF NOT EXISTS email text,
ADD COLUMN IF NOT EXISTS is_online boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS last_seen timestamp with time zone DEFAULT now();

-- Create index on username for faster lookups
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- Create blocked_contacts table
CREATE TABLE IF NOT EXISTS public.blocked_contacts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  blocked_user_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, blocked_user_id)
);

-- Enable RLS on blocked_contacts
ALTER TABLE public.blocked_contacts ENABLE ROW LEVEL SECURITY;

-- RLS policies for blocked_contacts
CREATE POLICY "Users can view own blocked contacts" 
ON public.blocked_contacts 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can block contacts" 
ON public.blocked_contacts 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unblock contacts" 
ON public.blocked_contacts 
FOR DELETE 
USING (auth.uid() = user_id);

-- Add unique constraint on contacts to prevent duplicates
ALTER TABLE public.contacts 
ADD CONSTRAINT contacts_unique_pair UNIQUE (user_id, contact_user_id);

-- Function to check if a contact exists between two users
CREATE OR REPLACE FUNCTION public.is_contact(_user_id uuid, _contact_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.contacts
    WHERE user_id = _user_id
      AND contact_user_id = _contact_id
  )
$$;

-- Function to check if a user is blocked
CREATE OR REPLACE FUNCTION public.is_blocked(_user_id uuid, _blocked_by uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.blocked_contacts
    WHERE user_id = _blocked_by
      AND blocked_user_id = _user_id
  )
$$;

-- Update messages RLS to enforce contact-only messaging
DROP POLICY IF EXISTS "Users can send messages" ON public.messages;
CREATE POLICY "Users can send messages to contacts only" 
ON public.messages 
FOR INSERT 
WITH CHECK (
  auth.uid() = sender_id 
  AND public.is_contact(auth.uid(), receiver_id)
  AND NOT public.is_blocked(auth.uid(), receiver_id)
);

-- Enable realtime for blocked_contacts
ALTER PUBLICATION supabase_realtime ADD TABLE public.blocked_contacts;