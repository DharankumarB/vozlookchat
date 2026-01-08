import { useState, useEffect, useRef, useCallback } from "react";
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
  CheckCheck,
  Clock,
  Trash2
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import SelfDestructTimer, { DestructTime } from "./SelfDestructTimer";
import MessageContextMenu from "./MessageContextMenu";
import MessageCountdown from "./MessageCountdown";
import { toast } from "sonner";

interface Message {
  id: string;
  content: string;
  sender_id: string;
  receiver_id: string;
  created_at: string;
  read_at: string | null;
  status: string;
  destruct_at: string | null;
  deleted_for_sender: boolean;
  deleted_for_receiver: boolean;
  is_destructed: boolean;
}

interface ChatWindowProps {
  chatId: string;
  contactName?: string;
}

const ChatWindow = ({ chatId, contactName = "Contact" }: ChatWindowProps) => {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [destructTime, setDestructTime] = useState<DestructTime>(null);
  const { user } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Filter messages based on deletion status
  const getVisibleMessages = useCallback(() => {
    return messages.filter((msg) => {
      if (msg.is_destructed) return true; // Show placeholder for destructed
      if (msg.sender_id === user?.id && msg.deleted_for_sender) return true; // Show placeholder
      if (msg.receiver_id === user?.id && msg.deleted_for_receiver) return true; // Show placeholder
      if (msg.sender_id === user?.id && !msg.deleted_for_sender) return true;
      if (msg.receiver_id === user?.id && !msg.deleted_for_receiver) return true;
      return false;
    });
  }, [messages, user?.id]);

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
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const deletedId = payload.old.id;
          setMessages((prev) => prev.filter((m) => m.id !== deletedId));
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

    const destructAt = destructTime
      ? new Date(Date.now() + destructTime * 1000).toISOString()
      : null;

    const newMessage = {
      sender_id: user.id,
      receiver_id: chatId,
      content: message.trim(),
      destruct_at: destructAt,
    };

    const { error } = await supabase.from("messages").insert(newMessage);

    if (error) {
      console.error("Error sending message:", error);
    } else {
      setMessage("");
      if (destructTime) {
        toast("🔒 Self-destruct enabled", { duration: 2000 });
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDeleteForMe = async (msg: Message) => {
    const updateField = msg.sender_id === user?.id
      ? { deleted_for_sender: true }
      : { deleted_for_receiver: true };

    const { error } = await supabase
      .from("messages")
      .update(updateField)
      .eq("id", msg.id);

    if (error) {
      console.error("Error deleting message:", error);
    } else {
      toast("🗑️ Message deleted", { duration: 2000 });
    }
  };

  const handleDeleteForChat = async (msg: Message) => {
    const { error } = await supabase
      .from("messages")
      .update({ deleted_for_sender: true, deleted_for_receiver: true })
      .eq("id", msg.id);

    if (error) {
      console.error("Error deleting message:", error);
    } else {
      toast("🗑️ Message deleted", { duration: 2000 });
    }
  };

  const handleMessageExpired = useCallback(async (msgId: string) => {
    // Mark as destructed in database
    await supabase
      .from("messages")
      .update({ is_destructed: true })
      .eq("id", msgId);
    
    toast("🕒 Message expired", { duration: 2000 });
  }, []);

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

  const isMessageDeleted = (msg: Message) => {
    if (msg.is_destructed) return true;
    if (msg.sender_id === user?.id && msg.deleted_for_sender) return true;
    if (msg.receiver_id === user?.id && msg.deleted_for_receiver) return true;
    return false;
  };

  const getDeletePlaceholder = (msg: Message) => {
    if (msg.is_destructed) {
      return "🕒 This message has disappeared.";
    }
    return "🗑️ Message deleted.";
  };

  const visibleMessages = getVisibleMessages();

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
        ) : visibleMessages.length === 0 ? (
          <div className="flex justify-center">
            <span className="text-muted-foreground">No messages yet. Say hello!</span>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const deleted = isMessageDeleted(msg);
            const isSender = msg.sender_id === user?.id;

            if (deleted) {
              return (
                <div
                  key={msg.id}
                  className={`flex ${isSender ? "justify-end" : "justify-start"}`}
                >
                  <div className="max-w-md px-4 py-3 rounded-2xl bg-muted/50 border border-border/50">
                    <p className="text-sm text-muted-foreground italic">
                      {getDeletePlaceholder(msg)}
                    </p>
                    <span className="text-xs text-muted-foreground/50">
                      {formatTime(msg.created_at)}
                    </span>
                  </div>
                </div>
              );
            }

            return (
              <MessageContextMenu
                key={msg.id}
                isSender={isSender}
                onDeleteForMe={() => handleDeleteForMe(msg)}
                onDeleteForChat={() => handleDeleteForChat(msg)}
              >
                <div
                  className={`flex ${isSender ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-md px-4 py-3 rounded-2xl cursor-context-menu ${
                      isSender
                        ? "bg-primary text-primary-foreground rounded-br-md"
                        : "glass rounded-bl-md"
                    }`}
                  >
                    <p className="text-sm">{msg.content}</p>
                    <div className={`flex items-center gap-1 mt-1 ${
                      isSender ? "justify-end" : "justify-start"
                    }`}>
                      <span className={`text-xs ${
                        isSender ? "text-primary-foreground/70" : "text-muted-foreground"
                      }`}>
                        {formatTime(msg.created_at)}
                      </span>
                      {isSender && (
                        msg.status === 'read' ? (
                          <CheckCheck className="w-4 h-4 text-blue-400" />
                        ) : msg.status === 'delivered' ? (
                          <CheckCheck className="w-4 h-4 text-primary-foreground/70" />
                        ) : (
                          <Check className="w-4 h-4 text-primary-foreground/70" />
                        )
                      )}
                    </div>
                    {msg.destruct_at && !msg.is_destructed && (
                      <MessageCountdown
                        destructAt={msg.destruct_at}
                        onExpired={() => handleMessageExpired(msg.id)}
                      />
                    )}
                  </div>
                </div>
              </MessageContextMenu>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="p-4 border-t border-border glass">
        <div className="flex items-center gap-3">
          <SelfDestructTimer value={destructTime} onChange={setDestructTime} />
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
