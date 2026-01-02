-- Add status column to messages table for better tracking
ALTER TABLE public.messages 
ADD COLUMN IF NOT EXISTS status text DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'read'));

-- Create index for faster message queries
CREATE INDEX IF NOT EXISTS idx_messages_conversation 
ON public.messages (sender_id, receiver_id, created_at DESC);

-- Create index for unread messages
CREATE INDEX IF NOT EXISTS idx_messages_unread 
ON public.messages (receiver_id, read_at) WHERE read_at IS NULL;