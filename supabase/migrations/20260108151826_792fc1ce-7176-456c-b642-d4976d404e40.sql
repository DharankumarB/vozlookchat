-- Add self-destruct and deletion tracking columns to messages
ALTER TABLE public.messages 
ADD COLUMN destruct_at TIMESTAMPTZ DEFAULT NULL,
ADD COLUMN deleted_for_sender BOOLEAN DEFAULT false,
ADD COLUMN deleted_for_receiver BOOLEAN DEFAULT false,
ADD COLUMN is_destructed BOOLEAN DEFAULT false;

-- Create index for efficient cleanup of expired messages
CREATE INDEX idx_messages_destruct_at ON public.messages (destruct_at) WHERE destruct_at IS NOT NULL AND is_destructed = false;

-- Allow users to delete their own messages (update deleted flags)
CREATE POLICY "Sender can soft delete messages" 
ON public.messages 
FOR UPDATE
USING (auth.uid() = sender_id);

-- Allow actual deletion of self-destructed messages
CREATE POLICY "Users can delete own messages" 
ON public.messages 
FOR DELETE
USING (auth.uid() = sender_id OR auth.uid() = receiver_id);