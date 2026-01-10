import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

interface TypingIndicatorProps {
  avatarUrl?: string | null;
  name: string;
}

const TypingIndicator = ({ avatarUrl, name }: TypingIndicatorProps) => {
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="flex items-end gap-2 justify-start animate-in fade-in slide-in-from-bottom-2 duration-200">
      <Avatar className="w-8 h-8 shrink-0">
        <AvatarImage src={avatarUrl || undefined} alt={name} />
        <AvatarFallback className="text-xs bg-gradient-to-br from-primary/50 to-accent/50">
          {getInitials(name)}
        </AvatarFallback>
      </Avatar>
      <div className="px-4 py-3 rounded-2xl glass rounded-bl-md">
        <div className="flex items-center gap-1">
          <div className="flex gap-1">
            <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          <span className="text-xs text-muted-foreground ml-2">{name} is typing...</span>
        </div>
      </div>
    </div>
  );
};

export default TypingIndicator;
