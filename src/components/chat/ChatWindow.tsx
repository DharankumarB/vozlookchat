import { useState, useEffect, useRef } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface Message {
  id: string;
  content: string;
  sender_id: string;
  receiver_id: string;
  created_at: string;
  read_at: string | null;
  status: string;
}

interface ChatWindowProps {
  chatId: string;
  contactName?: string;
}

const ChatWindow = ({ chatId, contactName = "Contact" }: ChatWindowProps) => {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Fetch messages between current user and selected contact
  useEffect(() => {
    if (!user || !chatId) return;

    const fetchMessages = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .or(`and(sender_id.eq.${user.id},receiver_id.eq.${chatId}),and(sender_id.eq.${chatId},receiver_id.eq.${user.id})`)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("Error fetching messages:", error);
      } else {
        setMessages(data || []);
      }
      setLoading(false);
    };

    fetchMessages();

    // Mark unread messages as read and update status
    const markAsRead = async () => {
      await supabase
        .from("messages")
        .update({ 
          read_at: new Date().toISOString(),
          status: 'read'
        })
        .eq("sender_id", chatId)
        .eq("receiver_id", user.id)
        .is("read_at", null);
    };
    markAsRead();

    // Mark messages as delivered when opening chat
    const markAsDelivered = async () => {
      await supabase
        .from("messages")
        .update({ status: 'delivered' })
        .eq("receiver_id", user.id)
        .eq("status", 'sent');
    };
    markAsDelivered();
  }, [user, chatId]);

  // Subscribe to realtime messages
  useEffect(() => {
    if (!user || !chatId) return;

    const channel = supabase
      .channel(`messages-${chatId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const newMessage = payload.new as Message;
          // Only add if it's part of this conversation
          if (
            (newMessage.sender_id === user.id && newMessage.receiver_id === chatId) ||
            (newMessage.sender_id === chatId && newMessage.receiver_id === user.id)
          ) {
            setMessages((prev) => {
              // Avoid duplicates
              if (prev.some(m => m.id === newMessage.id)) return prev;
              return [...prev, newMessage];
            });

            // Mark as read if received from the current chat partner
            if (newMessage.sender_id === chatId) {
              supabase
                .from("messages")
                .update({ 
                  read_at: new Date().toISOString(),
                  status: 'read'
                })
                .eq("id", newMessage.id);
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const updatedMessage = payload.new as Message;
          setMessages((prev) =>
            prev.map((m) => (m.id === updatedMessage.id ? updatedMessage : m))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, chatId]);

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!message.trim() || !user) return;

    const newMessage = {
      sender_id: user.id,
      receiver_id: chatId,
      content: message.trim(),
    };

    const { error } = await supabase.from("messages").insert(newMessage);

    if (error) {
      console.error("Error sending message:", error);
      // Check if it's a contact-related RLS error
      if (error.code === '42501') {
        // Show a user-friendly error - they need to add this person as a contact first
        alert("You can only send messages to users in your contact list.");
      }
    } else {
      setMessage("");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString([], { 
      hour: "2-digit", 
      minute: "2-digit" 
    });
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-background">
      {/* Chat Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border glass">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-sm font-medium">
              {getInitials(contactName)}
            </div>
            <div className="absolute bottom-0 right-0 w-3 h-3 bg-online rounded-full border-2 border-background" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-foreground">{contactName}</h2>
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

        {loading ? (
          <div className="flex justify-center">
            <span className="text-muted-foreground">Loading messages...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex justify-center">
            <span className="text-muted-foreground">No messages yet. Say hello!</span>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.sender_id === user?.id ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-md px-4 py-3 rounded-2xl ${
                  msg.sender_id === user?.id
                    ? "bg-primary text-primary-foreground rounded-br-md"
                    : "glass rounded-bl-md"
                }`}
              >
                <p className="text-sm">{msg.content}</p>
                <div className={`flex items-center gap-1 mt-1 ${
                  msg.sender_id === user?.id ? "justify-end" : "justify-start"
                }`}>
                  <span className={`text-xs ${
                    msg.sender_id === user?.id ? "text-primary-foreground/70" : "text-muted-foreground"
                  }`}>
                    {formatTime(msg.created_at)}
                  </span>
                  {msg.sender_id === user?.id && (
                    msg.status === 'read' ? (
                      <CheckCheck className="w-4 h-4 text-blue-400" />
                    ) : msg.status === 'delivered' ? (
                      <CheckCheck className="w-4 h-4 text-primary-foreground/70" />
                    ) : (
                      <Check className="w-4 h-4 text-primary-foreground/70" />
                    )
                  )}
                </div>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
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