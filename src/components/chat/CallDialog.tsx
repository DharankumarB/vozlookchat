import { useState, useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff } from "lucide-react";

interface CallDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contactName: string;
  isVideo?: boolean;
}

const CallDialog = ({ open, onOpenChange, contactName, isVideo = false }: CallDialogProps) => {
  const [callStatus, setCallStatus] = useState<'calling' | 'connected' | 'ended'>('calling');
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(isVideo);

  useEffect(() => {
    if (open) {
      setCallStatus('calling');
      setDuration(0);
      
      // Simulate connecting after 2 seconds
      const connectTimer = setTimeout(() => {
        setCallStatus('connected');
      }, 2000);

      return () => clearTimeout(connectTimer);
    }
  }, [open]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (callStatus === 'connected') {
      interval = setInterval(() => {
        setDuration(d => d + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [callStatus]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleEndCall = () => {
    setCallStatus('ended');
    setTimeout(() => {
      onOpenChange(false);
    }, 500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-sm">
        <div className="flex flex-col items-center py-8">
          {/* Avatar */}
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-2xl font-bold text-foreground mb-4">
            {contactName.split(' ').map(n => n[0]).join('').slice(0, 2)}
          </div>

          {/* Name */}
          <h2 className="text-xl font-semibold text-foreground mb-2">{contactName}</h2>

          {/* Status */}
          <p className="text-muted-foreground mb-6">
            {callStatus === 'calling' && (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                Calling...
              </span>
            )}
            {callStatus === 'connected' && (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 bg-online rounded-full" />
                {formatDuration(duration)}
              </span>
            )}
            {callStatus === 'ended' && 'Call ended'}
          </p>

          {/* Controls */}
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              className={`rounded-full w-12 h-12 ${isMuted ? 'bg-destructive/20' : ''}`}
              onClick={() => setIsMuted(!isMuted)}
            >
              {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </Button>

            <Button
              variant="destructive"
              size="icon"
              className="rounded-full w-14 h-14"
              onClick={handleEndCall}
            >
              <PhoneOff className="w-6 h-6" />
            </Button>

            <Button
              variant="outline"
              size="icon"
              className={`rounded-full w-12 h-12 ${isVideoOn ? 'bg-primary/20' : ''}`}
              onClick={() => setIsVideoOn(!isVideoOn)}
            >
              {isVideoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </Button>
          </div>

          {/* Encryption notice */}
          <p className="text-xs text-muted-foreground mt-6 flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-primary rounded-full" />
            End-to-end encrypted
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CallDialog;
