import { useState, useEffect, useRef, useCallback } from "react";
import { 
  Phone, 
  Video, 
  MoreVertical, 
  Smile, 
  Mic, 
  Send,
  Shield,
  Check,
  CheckCheck,
  Image,
  Download,
  X,
  ArrowLeft,
  RotateCcw,
  AlertCircle
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import SelfDestructTimer, { DestructTime } from "./SelfDestructTimer";
import MessageContextMenu from "./MessageContextMenu";
import MessageCountdown from "./MessageCountdown";
import TypingIndicator from "./TypingIndicator";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";
import { useTypingIndicator } from "@/hooks/useTypingIndicator";
import { formatLastSeen } from "@/hooks/usePresence";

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
  image_url: string | null;
}

interface FailedMessage {
  id: string;
  content: string;
  imageFile: File | null;
  imagePreview: string | null;
  destructTime: DestructTime;
  created_at: string;
}

interface UserProfile {
  avatar_url: string | null;
  full_name: string | null;
  is_online?: boolean;
  last_seen?: string | null;
  show_online_status?: boolean;
  show_last_seen?: boolean;
}

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  // iOS Photos can return HEIC/HEIF; we still allow upload for reliability.
  "image/heic",
  "image/heif",
];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

interface ChatWindowProps {
  chatId: string;
  contactName?: string;
  onBack?: () => void;
}

const ChatWindow = ({ chatId, contactName = "Contact", onBack }: ChatWindowProps) => {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [destructTime, setDestructTime] = useState<DestructTime>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isImageReady, setIsImageReady] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);
  const [contactProfile, setContactProfile] = useState<UserProfile | null>(null);
  const [failedMessages, setFailedMessages] = useState<FailedMessage[]>([]);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const { user } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { isOtherUserTyping, sendTyping, sendStopTyping } = useTypingIndicator({
    chatId,
    userId: user?.id,
  });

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

  // Fetch profiles for both users
  const fetchProfiles = useCallback(async () => {
    if (!user || !chatId) return;

    // Fetch my profile
    const { data: myData } = await supabase
      .from("profiles")
      .select("avatar_url, full_name")
      .eq("user_id", user.id)
      .single();
    
    if (myData) {
      setMyProfile(myData);
    }

    // Fetch contact's profile with presence info
    const { data: contactData } = await supabase
      .from("profiles")
      .select("avatar_url, full_name, is_online, last_seen, show_online_status, show_last_seen")
      .eq("user_id", chatId)
      .single();
    
    if (contactData) {
      setContactProfile(contactData);
    }
  }, [user, chatId]);

  useEffect(() => {
    if (!user || !chatId) return;

    fetchProfiles();

    // Subscribe to profile updates for real-time avatar changes
    const profileChannel = supabase
      .channel(`profiles-${chatId}-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `user_id=in.(${user.id},${chatId})`,
        },
        () => {
          fetchProfiles();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(profileChannel);
    };
  }, [user, chatId, fetchProfiles]);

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

  const handleImageSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!file) return;

    // Validate file type (mobile browsers can return HEIC/HEIF)
    if (!file.type || !file.type.startsWith("image/") || !ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Please choose an image (JPG/PNG/WEBP). Some formats may not be supported.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Validate file size
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error("This image is too large. Please choose one under 5MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsImageReady(false);

    // Mobile-safe: read into memory first, then enable Send.
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === "string" && result) {
        setImagePreview(result);
        setSelectedImage(file);
        setIsImageReady(true);
      } else {
        toast.error("Couldn't read the image. Please try again.");
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };
    reader.onerror = () => {
      toast.error("Couldn't read the image. Please try again.");
      if (fileInputRef.current) fileInputRef.current.value = "";
    };

    reader.readAsDataURL(file);
  }, []);

  const clearSelectedImage = useCallback(() => {
    setSelectedImage(null);
    setImagePreview(null);
    setIsImageReady(false);
    // Reset file input - important for mobile to allow re-selecting same file
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const uploadImage = async (file: File): Promise<string | null> => {
    if (!user) return null;

    const mimeToExt: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/heic": "heic",
      "image/heif": "heif",
    };

    const nameExt = file.name?.includes(".") ? file.name.split(".").pop() : undefined;
    const fileExt = (nameExt || mimeToExt[file.type] || "jpg").toLowerCase();

    const fileName = `${user.id}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("chat-images")
      .upload(fileName, file, {
        contentType: file.type || undefined,
        upsert: false,
      });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      toast.error("Image upload failed. Please try again.");
      return null;
    }

    const { data: publicUrl } = supabase.storage.from("chat-images").getPublicUrl(fileName);
    return publicUrl.publicUrl;
  };

  const handleSend = async () => {
    if (!user) return;
    if ((!message.trim() && !selectedImage)) return;

    // On mobile, ensure the file has been fully read into state before sending.
    if (selectedImage && !isImageReady) {
      toast.error("Image is still loading. Please wait a moment and try again.");
      return;
    }

    // Store message data for potential retry
    const messageContent = message.trim();
    const messageImageFile = selectedImage;
    const messageImagePreview = imagePreview;
    const messageDestructTime = destructTime;

    setUploadingImage(!!selectedImage);

    let imageUrl: string | null = null;
    if (messageImageFile) {
      imageUrl = await uploadImage(messageImageFile);
      if (!imageUrl) {
        // Upload failed - add to failed messages for retry
        const failedMsg: FailedMessage = {
          id: `failed-${Date.now()}`,
          content: messageContent,
          imageFile: messageImageFile,
          imagePreview: messageImagePreview,
          destructTime: messageDestructTime,
          created_at: new Date().toISOString(),
        };
        setFailedMessages(prev => [...prev, failedMsg]);
        setMessage("");
        clearSelectedImage();
        setUploadingImage(false);
        return;
      }
    }

    const destructAt = messageDestructTime
      ? new Date(Date.now() + messageDestructTime * 1000).toISOString()
      : null;

    const newMessage = {
      sender_id: user.id,
      receiver_id: chatId,
      content: messageContent || (imageUrl ? "" : ""),
      destruct_at: destructAt,
      image_url: imageUrl,
    };

    const { error } = await supabase.from("messages").insert(newMessage);

    if (error) {
      console.error("Error sending message:", error);
      // Add to failed messages for retry
      const failedMsg: FailedMessage = {
        id: `failed-${Date.now()}`,
        content: messageContent,
        imageFile: messageImageFile,
        imagePreview: messageImagePreview,
        destructTime: messageDestructTime,
        created_at: new Date().toISOString(),
      };
      setFailedMessages(prev => [...prev, failedMsg]);
      toast.error("Message not sent. Tap retry to try again.");
    } else {
      if (messageDestructTime) {
        toast("🔒 Self-destruct enabled", { duration: 2000 });
      }
    }
    setMessage("");
    clearSelectedImage();
    setUploadingImage(false);
  };

  const handleRetry = async (failedMsg: FailedMessage) => {
    if (!user) return;
    
    setRetryingId(failedMsg.id);

    let imageUrl: string | null = null;
    if (failedMsg.imageFile) {
      imageUrl = await uploadImage(failedMsg.imageFile);
      if (!imageUrl) {
        setRetryingId(null);
        toast.error("Upload failed. Please try again.");
        return;
      }
    }

    const destructAt = failedMsg.destructTime
      ? new Date(Date.now() + failedMsg.destructTime * 1000).toISOString()
      : null;

    const newMessage = {
      sender_id: user.id,
      receiver_id: chatId,
      content: failedMsg.content || (imageUrl ? "" : ""),
      destruct_at: destructAt,
      image_url: imageUrl,
    };

    const { error } = await supabase.from("messages").insert(newMessage);

    if (error) {
      console.error("Error retrying message:", error);
      toast.error("Still couldn't send. Please try again.");
    } else {
      // Remove from failed messages on success
      setFailedMessages(prev => prev.filter(m => m.id !== failedMsg.id));
      toast.success("Message sent!");
    }
    setRetryingId(null);
  };

  const handleDismissFailedMessage = (id: string) => {
    setFailedMessages(prev => prev.filter(m => m.id !== id));
  };

  const handleDownloadImage = async (imageUrl: string) => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `image-${Date.now()}.${blob.type.split('/')[1] || 'jpg'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast("📥 Image downloaded", { duration: 2000 });
    } catch (error) {
      console.error("Download error:", error);
      toast.error("Couldn't download image. Please try again.");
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
      <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-border glass">
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Back button - only shown on mobile */}
          {onBack && (
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={onBack}
              className="shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
          )}
          <div className="relative">
            {contactProfile?.avatar_url ? (
              <img
                src={contactProfile.avatar_url}
                alt={contactName}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover"
              />
            ) : (
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-sm font-medium">
                {getInitials(contactName)}
              </div>
            )}
            {/* Online indicator - only show if contact allows it */}
            {contactProfile?.show_online_status !== false && contactProfile?.is_online && (
              <div className="absolute bottom-0 right-0 w-2.5 h-2.5 sm:w-3 sm:h-3 bg-green-500 rounded-full border-2 border-background" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-foreground text-sm sm:text-base truncate max-w-[120px] sm:max-w-none">{contactName}</h2>
              <Shield className="w-4 h-4 text-primary shrink-0" />
            </div>
            <p className="text-xs text-muted-foreground">
              {/* Show presence status based on privacy settings */}
              {contactProfile?.show_online_status !== false && contactProfile?.is_online
                ? 'Online'
                : contactProfile?.show_last_seen !== false && contactProfile?.last_seen
                  ? formatLastSeen(contactProfile.last_seen)
                  : 'Offline'
              } • Encrypted
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="icon" className="hidden sm:flex">
            <Phone className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon" className="hidden sm:flex">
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
          <div className="flex flex-col items-center justify-center py-8">
            <span className="text-muted-foreground">No messages yet ✉️</span>
            <span className="text-sm text-muted-foreground/70 mt-1">Send your first message to start the conversation.</span>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const deleted = isMessageDeleted(msg);
            const isSender = msg.sender_id === user?.id;
            const profile = isSender ? myProfile : contactProfile;
            const avatarName = isSender ? (myProfile?.full_name || "Me") : contactName;

            if (deleted) {
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isSender ? "justify-end" : "justify-start"}`}
                >
                  {!isSender && (
                    <Avatar className="w-8 h-8 shrink-0">
                      <AvatarImage src={profile?.avatar_url || undefined} alt={avatarName} />
                      <AvatarFallback className="text-xs bg-gradient-to-br from-primary/50 to-accent/50">
                        {getInitials(avatarName)}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div className="max-w-md px-4 py-3 rounded-2xl bg-muted/50 border border-border/50">
                    <p className="text-sm text-muted-foreground italic">
                      {getDeletePlaceholder(msg)}
                    </p>
                    <span className="text-xs text-muted-foreground/50">
                      {formatTime(msg.created_at)}
                    </span>
                  </div>
                  {isSender && (
                    <Avatar className="w-8 h-8 shrink-0">
                      <AvatarImage src={profile?.avatar_url || undefined} alt={avatarName} />
                      <AvatarFallback className="text-xs bg-gradient-to-br from-primary/50 to-accent/50">
                        {getInitials(avatarName)}
                      </AvatarFallback>
                    </Avatar>
                  )}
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
                  className={`flex items-end gap-2 ${isSender ? "justify-end" : "justify-start"}`}
                >
                  {!isSender && (
                    <Avatar className="w-8 h-8 shrink-0">
                      <AvatarImage src={profile?.avatar_url || undefined} alt={avatarName} />
                      <AvatarFallback className="text-xs bg-gradient-to-br from-primary/50 to-accent/50">
                        {getInitials(avatarName)}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div
                    className={`max-w-md px-4 py-3 rounded-2xl cursor-context-menu ${
                      isSender
                        ? "bg-primary text-primary-foreground rounded-br-md"
                        : "glass rounded-bl-md"
                    }`}
                  >
                    {msg.image_url && (
                      <div className="mb-2 relative group">
                        <img
                          src={msg.image_url}
                          alt="Shared image"
                          className="rounded-lg max-w-full max-h-64 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() => setViewingImage(msg.image_url)}
                        />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownloadImage(msg.image_url!);
                          }}
                          className="absolute bottom-2 right-2 p-2 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70"
                        >
                          <Download className="w-4 h-4 text-white" />
                        </button>
                      </div>
                    )}
                    {msg.content && <p className="text-sm">{msg.content}</p>}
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
                  {isSender && (
                    <Avatar className="w-8 h-8 shrink-0">
                      <AvatarImage src={profile?.avatar_url || undefined} alt={avatarName} />
                      <AvatarFallback className="text-xs bg-gradient-to-br from-primary/50 to-accent/50">
                        {getInitials(avatarName)}
                      </AvatarFallback>
                    </Avatar>
                  )}
                </div>
              </MessageContextMenu>
            );
          })
        )}

        {/* Failed Messages with Retry */}
        {failedMessages.map((failedMsg) => (
          <div
            key={failedMsg.id}
            className="flex items-end gap-2 justify-end"
          >
            <div className="max-w-md px-4 py-3 rounded-2xl rounded-br-md bg-destructive/20 border border-destructive/40">
              {failedMsg.imagePreview && (
                <div className="mb-2">
                  <img
                    src={failedMsg.imagePreview}
                    alt="Failed image"
                    className="rounded-lg max-w-full max-h-64 object-cover opacity-70"
                  />
                </div>
              )}
              {failedMsg.content && <p className="text-sm text-foreground/70">{failedMsg.content}</p>}
              <div className="flex items-center gap-2 mt-2">
                <AlertCircle className="w-4 h-4 text-destructive" />
                <span className="text-xs text-destructive">Failed to send</span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => handleRetry(failedMsg)}
                  disabled={retryingId === failedMsg.id}
                >
                  {retryingId === failedMsg.id ? (
                    <span className="flex items-center gap-1">
                      <RotateCcw className="w-3 h-3 animate-spin" />
                      Retrying...
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <RotateCcw className="w-3 h-3" />
                      Retry
                    </span>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground"
                  onClick={() => handleDismissFailedMessage(failedMsg.id)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
            <Avatar className="w-8 h-8 shrink-0">
              <AvatarImage src={myProfile?.avatar_url || undefined} alt="Me" />
              <AvatarFallback className="text-xs bg-gradient-to-br from-primary/50 to-accent/50">
                {getInitials(myProfile?.full_name || "Me")}
              </AvatarFallback>
            </Avatar>
          </div>
        ))}
        
        {/* Typing Indicator */}
        {isOtherUserTyping && (
          <TypingIndicator
            avatarUrl={contactProfile?.avatar_url}
            name={contactName}
          />
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Image Viewer Modal */}
      {viewingImage && (
        <div 
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setViewingImage(null)}
        >
          <button
            className="absolute top-4 right-4 p-2 bg-white/10 rounded-full hover:bg-white/20 transition-colors"
            onClick={() => setViewingImage(null)}
          >
            <X className="w-6 h-6 text-white" />
          </button>
          <button
            className="absolute top-4 left-4 p-2 bg-white/10 rounded-full hover:bg-white/20 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadImage(viewingImage);
            }}
          >
            <Download className="w-6 h-6 text-white" />
          </button>
          <img
            src={viewingImage}
            alt="Full size image"
            className="max-w-full max-h-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Message Input */}
      <div className="p-3 sm:p-4 border-t border-border glass">
        {/* Image Preview */}
        {imagePreview && (
          <div className="mb-3 relative inline-block">
            <img
              src={imagePreview}
              alt="Selected image"
              className="max-h-32 rounded-lg border border-border"
            />
            <button
              onClick={clearSelectedImage}
              className="absolute -top-2 -right-2 p-1 bg-destructive text-destructive-foreground rounded-full hover:bg-destructive/90"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2 sm:gap-3">
          <SelfDestructTimer value={destructTime} onChange={setDestructTime} />
          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            capture={false}
            onChange={handleImageSelect}
            className="absolute w-0 h-0 opacity-0 overflow-hidden"
            aria-label="Select image"
          />
          <Button 
            variant="ghost" 
            size="icon" 
            className="shrink-0 h-9 w-9 sm:h-10 sm:w-10"
            onClick={() => fileInputRef.current?.click()}
          >
            <Image className="w-5 h-5" />
          </Button>
          <div className="flex-1 relative">
            <Input
              placeholder="Type a message..."
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (e.target.value.trim()) {
                  sendTyping();
                } else {
                  sendStopTyping();
                }
              }}
              onKeyDown={handleKeyPress}
              onBlur={sendStopTyping}
              className="pr-16 sm:pr-20 h-10 sm:h-11"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5 sm:gap-1">
              <button className="p-1 sm:p-1.5 hover:bg-secondary rounded-md transition-colors hidden sm:block">
                <Smile className="w-5 h-5 text-muted-foreground" />
              </button>
              <button className="p-1 sm:p-1.5 hover:bg-secondary rounded-md transition-colors">
                <Mic className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
          </div>
          <Button 
            variant="hero" 
            size="icon" 
            className="shrink-0 h-9 w-9 sm:h-10 sm:w-10"
            onClick={handleSend}
            disabled={(!message.trim() && !selectedImage) || uploadingImage || (selectedImage && !isImageReady)}
          >
            <Send className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;
