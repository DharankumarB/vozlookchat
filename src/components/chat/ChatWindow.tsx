import { useState } from "react";
import { 
  Phone, 
  Video, 
  MoreVertical, 
  Paperclip, 
  Smile, 
  Mic, 
  Send,
  Shield,
  Check,
  CheckCheck
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface Message {
  id: string;
  content: string;
  sender: "me" | "other";
  time: string;
  status: "sent" | "delivered" | "read";
}

const mockMessages: Message[] = [
  {
    id: "1",
    content: "Hey! Did you get the encrypted files I sent?",
    sender: "other",
    time: "10:30 AM",
    status: "read",
  },
  {
    id: "2",
    content: "Yes, just received them. Decrypting now...",
    sender: "me",
    time: "10:32 AM",
    status: "read",
  },
  {
    id: "3",
    content: "Perfect! Let me know if you have any issues with the keys.",
    sender: "other",
    time: "10:33 AM",
    status: "read",
  },
  {
    id: "4",
    content: "The files are encrypted and ready. I've also updated the safety numbers for our conversation.",
    sender: "other",
    time: "10:35 AM",
    status: "read",
  },
  {
    id: "5",
    content: "Great, I'll verify them now. Thanks for the update! 🔒",
    sender: "me",
    time: "10:36 AM",
    status: "delivered",
  },
];

interface ChatWindowProps {
  chatId: string;
}

const ChatWindow = ({ chatId }: ChatWindowProps) => {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState(mockMessages);

  const handleSend = () => {
    if (!message.trim()) return;
    
    const newMessage: Message = {
      id: Date.now().toString(),
      content: message,
      sender: "me",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      status: "sent",
    };
    
    setMessages([...messages, newMessage]);
    setMessage("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-background">
      {/* Chat Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border glass">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-sm font-medium">
              AC
            </div>
            <div className="absolute bottom-0 right-0 w-3 h-3 bg-online rounded-full border-2 border-background" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-foreground">Alice Chen</h2>
              <Shield className="w-4 h-4 text-primary" />
            </div>
            <p className="text-xs text-muted-foreground">Online • Encrypted</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon">
            <Phone className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon">
            <Video className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon">
            <MoreVertical className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {/* Encryption notice */}
        <div className="flex justify-center mb-6">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
            <Shield className="w-4 h-4 text-primary" />
            <span className="text-xs text-primary">Messages are end-to-end encrypted</span>
          </div>
        </div>

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.sender === "me" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-md px-4 py-3 rounded-2xl ${
                msg.sender === "me"
                  ? "bg-primary text-primary-foreground rounded-br-md"
                  : "glass rounded-bl-md"
              }`}
            >
              <p className="text-sm">{msg.content}</p>
              <div className={`flex items-center gap-1 mt-1 ${
                msg.sender === "me" ? "justify-end" : "justify-start"
              }`}>
                <span className={`text-xs ${
                  msg.sender === "me" ? "text-primary-foreground/70" : "text-muted-foreground"
                }`}>
                  {msg.time}
                </span>
                {msg.sender === "me" && (
                  msg.status === "read" ? (
                    <CheckCheck className="w-4 h-4 text-primary-foreground/70" />
                  ) : (
                    <Check className="w-4 h-4 text-primary-foreground/70" />
                  )
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Message Input */}
      <div className="p-4 border-t border-border glass">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="shrink-0">
            <Paperclip className="w-5 h-5" />
          </Button>
          <div className="flex-1 relative">
            <Input
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyPress}
              className="pr-20"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button className="p-1.5 hover:bg-secondary rounded-md transition-colors">
                <Smile className="w-5 h-5 text-muted-foreground" />
              </button>
              <button className="p-1.5 hover:bg-secondary rounded-md transition-colors">
                <Mic className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
          </div>
          <Button 
            variant="hero" 
            size="icon" 
            className="shrink-0"
            onClick={handleSend}
            disabled={!message.trim()}
          >
            <Send className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;
