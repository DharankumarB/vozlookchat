import { useState, useEffect } from "react";
import { Timer } from "lucide-react";

interface MessageCountdownProps {
  destructAt: string;
  onExpired: () => void;
}

const MessageCountdown = ({ destructAt, onExpired }: MessageCountdownProps) => {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    const calculateRemaining = () => {
      const now = Date.now();
      const target = new Date(destructAt).getTime();
      const remaining = Math.max(0, Math.ceil((target - now) / 1000));
      return remaining;
    };

    setSecondsLeft(calculateRemaining());

    const interval = setInterval(() => {
      const remaining = calculateRemaining();
      setSecondsLeft(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        onExpired();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [destructAt, onExpired]);

  if (secondsLeft === null || secondsLeft <= 0) return null;

  return (
    <div className="flex items-center gap-1 text-xs text-destructive/80 mt-1">
      <Timer className="w-3 h-3" />
      <span>{secondsLeft}s</span>
    </div>
  );
};

export default MessageCountdown;
