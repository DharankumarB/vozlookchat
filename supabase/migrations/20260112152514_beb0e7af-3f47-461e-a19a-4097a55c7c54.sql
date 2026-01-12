-- Add privacy settings columns to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS show_online_status boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS show_last_seen boolean DEFAULT true;

-- Enable realtime for profiles (for presence updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;