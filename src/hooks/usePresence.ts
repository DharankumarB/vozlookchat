import { useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface UsePresenceOptions {
  userId: string | undefined;
}

/**
 * Hook to manage user online/offline presence status.
 * Updates the user's is_online and last_seen fields in the profiles table.
 */
export const usePresence = ({ userId }: UsePresenceOptions) => {
  const isUpdatingRef = useRef(false);

  const setOnline = useCallback(async () => {
    if (!userId || isUpdatingRef.current) return;
    
    isUpdatingRef.current = true;
    try {
      await supabase
        .from('profiles')
        .update({ 
          is_online: true,
          last_seen: new Date().toISOString()
        })
        .eq('user_id', userId);
    } catch (error) {
      console.error('Error setting online status:', error);
    } finally {
      isUpdatingRef.current = false;
    }
  }, [userId]);

  const setOffline = useCallback(async () => {
    if (!userId) return;
    
    try {
      await supabase
        .from('profiles')
        .update({ 
          is_online: false,
          last_seen: new Date().toISOString()
        })
        .eq('user_id', userId);
    } catch (error) {
      console.error('Error setting offline status:', error);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    // Set online when hook mounts
    setOnline();

    // Update presence periodically (every 30 seconds)
    const interval = setInterval(setOnline, 30000);

    // Handle visibility change (tab switching)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setOnline();
      } else {
        setOffline();
      }
    };

    // Handle before unload (closing tab/browser)
    const handleBeforeUnload = () => {
      // Use sendBeacon for reliable offline status on page close
      const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/profiles?user_id=eq.${userId}`;
      const body = JSON.stringify({ 
        is_online: false, 
        last_seen: new Date().toISOString() 
      });
      
      navigator.sendBeacon?.(url, new Blob([body], { type: 'application/json' }));
    };

    // Handle window focus/blur
    const handleFocus = () => setOnline();
    const handleBlur = () => {
      // Delay offline to avoid flickering on quick tab switches
      setTimeout(() => {
        if (!document.hasFocus()) {
          setOffline();
        }
      }, 1000);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('blur', handleBlur);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('blur', handleBlur);
      
      // Set offline when component unmounts
      setOffline();
    };
  }, [userId, setOnline, setOffline]);

  return { setOnline, setOffline };
};

/**
 * Format last seen timestamp into human-readable text
 */
export const formatLastSeen = (lastSeen: string | null | undefined): string => {
  if (!lastSeen) return 'Offline';
  
  const date = new Date(lastSeen);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  // If less than 2 minutes ago, consider as "just now"
  if (diffMins < 2) {
    return 'Last seen just now';
  }

  // If less than an hour
  if (diffMins < 60) {
    return `Last seen ${diffMins} min ago`;
  }

  // If today
  if (diffHours < 24 && date.getDate() === now.getDate()) {
    return `Last seen today at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }

  // If yesterday
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.getDate() === yesterday.getDate() && diffDays < 2) {
    return `Last seen yesterday at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }

  // If within a week
  if (diffDays < 7) {
    const dayName = date.toLocaleDateString([], { weekday: 'long' });
    return `Last seen ${dayName} at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }

  // Otherwise show full date
  return `Last seen ${date.toLocaleDateString()}`;
};
