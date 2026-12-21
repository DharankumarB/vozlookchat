import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface UseTypingIndicatorProps {
  chatId: string;
  userId: string | undefined;
}

export const useTypingIndicator = ({ chatId, userId }: UseTypingIndicatorProps) => {
  const [isOtherUserTyping, setIsOtherUserTyping] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Debounce function to stop sending typing after inactivity
  const stopTypingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!userId || !chatId) return;

    // Create a unique channel for this conversation
    const channelName = `typing-${[userId, chatId].sort().join('-')}`;
    
    const channel = supabase.channel(channelName, {
      config: {
        presence: {
          key: userId,
        },
      },
    });

    channel
      .on('broadcast', { event: 'typing' }, (payload) => {
        if (payload.payload.userId === chatId) {
          setIsOtherUserTyping(true);
          
          // Clear previous timeout
          if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
          }
          
          // Set timeout to hide typing indicator after 3 seconds
          typingTimeoutRef.current = setTimeout(() => {
            setIsOtherUserTyping(false);
          }, 3000);
        }
      })
      .on('broadcast', { event: 'stop_typing' }, (payload) => {
        if (payload.payload.userId === chatId) {
          setIsOtherUserTyping(false);
          if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
          }
        }
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (stopTypingTimeout.current) {
        clearTimeout(stopTypingTimeout.current);
      }
      supabase.removeChannel(channel);
    };
  }, [userId, chatId]);

  const sendTyping = useCallback(() => {
    if (!channelRef.current || !userId) return;

    channelRef.current.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId },
    });

    // Reset stop typing timeout
    if (stopTypingTimeout.current) {
      clearTimeout(stopTypingTimeout.current);
    }
    
    // Auto-stop typing after 2 seconds of inactivity
    stopTypingTimeout.current = setTimeout(() => {
      sendStopTyping();
    }, 2000);
  }, [userId]);

  const sendStopTyping = useCallback(() => {
    if (!channelRef.current || !userId) return;

    channelRef.current.send({
      type: 'broadcast',
      event: 'stop_typing',
      payload: { userId },
    });

    if (stopTypingTimeout.current) {
      clearTimeout(stopTypingTimeout.current);
      stopTypingTimeout.current = null;
    }
  }, [userId]);

  return {
    isOtherUserTyping,
    sendTyping,
    sendStopTyping,
  };
};
