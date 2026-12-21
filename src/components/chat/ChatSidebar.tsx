import { useState, useEffect, useCallback } from "react";
import { Search, Settings, Edit, Shield, Phone, Video, LogOut, Users, MessageCircle, Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Logo from "@/components/Logo";
import AddContactDialog from "./AddContactDialog";
import CallDialog from "./CallDialog";
import ContactProfileDialog from "./ContactProfileDialog";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface Contact {
  id: string;
  contact_user_id: string;
  nickname: string | null;
  profile?: {
    full_name: string | null;
    avatar_url: string | null;
    status_message: string | null;
    username?: string | null;
    is_online?: boolean;
    last_seen?: string | null;
    show_online_status?: boolean;
    show_last_seen?: boolean;
  };
  lastMessage?: string;
  lastMessageTime?: string;
  unread: number;
}

interface ChatSidebarProps {
  selectedChat: string | null;
  onSelectChat: (id: string, name: string) => void;
  onOpenSettings: () => void;
  isMobile?: boolean;
}

const ChatSidebar = ({ selectedChat, onSelectChat, onOpenSettings, isMobile }: ChatSidebarProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"chats" | "contacts">("chats");
  const [callOpen, setCallOpen] = useState(false);
  const [callingContact, setCallingContact] = useState("");
  const [isVideoCall, setIsVideoCall] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [selectedContactForProfile, setSelectedContactForProfile] = useState<Contact | null>(null);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Fetch contacts with their profiles and last messages
  const fetchContacts = useCallback(async () => {
    if (!user) return;
    
    setLoading(true);
    
    // Get contacts
    const { data: contactsData, error: contactsError } = await supabase
      .from("contacts")
      .select("*")
      .eq("user_id", user.id);

    if (contactsError) {
      console.error("Error fetching contacts:", contactsError);
      setLoading(false);
      return;
    }

    // Get profiles for all contacts
    const contactUserIds = contactsData.map(c => c.contact_user_id);
    
    if (contactUserIds.length === 0) {
      setContacts([]);
      setLoading(false);
      return;
    }

    // Only select necessary fields - exclude email for privacy
    const { data: profilesData } = await supabase
      .from("profiles")
      .select("user_id, full_name, avatar_url, status_message, username, is_online, last_seen, show_online_status, show_last_seen")
      .in("user_id", contactUserIds);

    // Get last messages for each contact
    const contactsWithDetails = await Promise.all(
      contactsData.map(async (contact) => {
        const profile = profilesData?.find(p => p.user_id === contact.contact_user_id);
        
        // Get last message
        const { data: lastMessageData } = await supabase
          .from("messages")
          .select("content, created_at")
          .or(`and(sender_id.eq.${user.id},receiver_id.eq.${contact.contact_user_id}),and(sender_id.eq.${contact.contact_user_id},receiver_id.eq.${user.id})`)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        // Get unread count
        const { count: unreadCount } = await supabase
          .from("messages")
          .select("*", { count: "exact", head: true })
          .eq("sender_id", contact.contact_user_id)
          .eq("receiver_id", user.id)
          .is("read_at", null);

        return {
          ...contact,
          profile: profile ? {
            full_name: profile.full_name,
            avatar_url: profile.avatar_url,
            status_message: profile.status_message,
            username: profile.username,
            is_online: profile.is_online,
            last_seen: profile.last_seen,
            show_online_status: profile.show_online_status,
            show_last_seen: profile.show_last_seen,
          } : undefined,
          lastMessage: lastMessageData?.content,
          lastMessageTime: lastMessageData?.created_at,
          unread: unreadCount || 0,
        };
      })
    );

    setContacts(contactsWithDetails);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user) return;

    fetchContacts();

    // Subscribe to new messages to update unread counts and last messages
    const messagesChannel = supabase
      .channel("sidebar-messages")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        () => {
          fetchContacts(); // Refetch to update unread counts
        }
      )
      .subscribe();

    // Subscribe to contact changes (INSERT, UPDATE, DELETE)
    const contactsChannel = supabase
      .channel("sidebar-contacts")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "contacts",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchContacts(); // Refetch contacts on any change
        }
      )
      .subscribe();

    // Subscribe to profile updates for real-time avatar changes
    const profilesChannel = supabase
      .channel("sidebar-profiles")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
        },
        () => {
          fetchContacts(); // Refetch to update avatars
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(messagesChannel);
      supabase.removeChannel(contactsChannel);
      supabase.removeChannel(profilesChannel);
    };
  }, [user, fetchContacts]);

  const getDisplayName = (contact: Contact) => {
    return contact.nickname || contact.profile?.full_name || "Unknown User";
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const formatTime = (dateString?: string) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "now";
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHours < 24) return `${diffHours}h`;
    return `${diffDays}d`;
  };

  const filteredContacts = contacts.filter((contact) =>
    getDisplayName(contact).toLowerCase().includes(searchQuery.toLowerCase())
  );

  // For chats tab: only show contacts with messages, sorted by recent
  const chatsWithMessages = filteredContacts
    .filter((c) => c.lastMessage)
    .sort((a, b) => {
      const timeA = a.lastMessageTime ? new Date(a.lastMessageTime).getTime() : 0;
      const timeB = b.lastMessageTime ? new Date(b.lastMessageTime).getTime() : 0;
      return timeB - timeA;
    });

  // For contacts tab: all contacts sorted alphabetically
  const allContacts = [...filteredContacts].sort((a, b) =>
    getDisplayName(a).localeCompare(getDisplayName(b))
  );

  const handleCall = (name: string, video: boolean = false) => {
    setCallingContact(name);
    setIsVideoCall(video);
    setCallOpen(true);
  };

  const handleLogout = async () => {
    await signOut();
    toast({
      title: "Logged out",
      description: "You have been securely logged out",
    });
    navigate("/");
  };

  const handleContactClick = (contact: Contact) => {
    onSelectChat(contact.contact_user_id, getDisplayName(contact));
    setActiveTab("chats");
  };

  const handleOpenProfile = (e: React.MouseEvent, contact: Contact) => {
    e.stopPropagation();
    setSelectedContactForProfile(contact);
    setProfileDialogOpen(true);
  };

  const renderContactItem = (contact: Contact, showLastMessage: boolean = true) => {
    const displayName = getDisplayName(contact);
    return (
      <div
        key={contact.id}
        className={`group w-full p-4 flex items-center gap-3 hover:bg-sidebar-accent transition-colors cursor-pointer ${
          selectedChat === contact.contact_user_id ? "bg-sidebar-accent" : ""
        }`}
        onClick={() => handleContactClick(contact)}
      >
        {/* Avatar */}
        <div className="relative">
          {contact.profile?.avatar_url ? (
            <img
              src={contact.profile.avatar_url}
              alt={displayName}
              className="w-12 h-12 rounded-full object-cover"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-sm font-medium text-foreground">
              {getInitials(displayName)}
            </div>
          )}
          {/* Online indicator - only show if contact allows it */}
          {contact.profile?.show_online_status !== false && contact.profile?.is_online && (
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-sidebar" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center justify-between mb-1">
            <span className="font-medium text-foreground truncate">{displayName}</span>
            <div className="flex items-center gap-1">
              {/* Profile info button */}
              <button
                onClick={(e) => handleOpenProfile(e, contact)}
                className="p-1.5 rounded-lg hover:bg-primary/20 transition-colors opacity-0 group-hover:opacity-100"
                title="View Profile"
              >
                <Info className="w-4 h-4 text-primary" />
              </button>
              {/* Call buttons - show on hover */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleCall(displayName, false);
                }}
                className="p-1.5 rounded-lg hover:bg-primary/20 transition-colors opacity-0 group-hover:opacity-100"
                title="Voice Call"
              >
                <Phone className="w-4 h-4 text-primary" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleCall(displayName, true);
                }}
                className="p-1.5 rounded-lg hover:bg-primary/20 transition-colors opacity-0 group-hover:opacity-100"
                title="Video Call"
              >
                <Video className="w-4 h-4 text-primary" />
              </button>
              {showLastMessage && (
                <span className="text-xs text-muted-foreground">
                  {formatTime(contact.lastMessageTime)}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground truncate">
              {showLastMessage
                ? contact.lastMessage || "No messages yet"
                : contact.profile?.status_message || "Available"}
            </p>
            {showLastMessage && contact.unread > 0 && (
              <span className="ml-2 px-2 py-0.5 text-xs font-medium bg-primary text-primary-foreground rounded-full">
                {contact.unread}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className={`${isMobile ? 'w-full' : 'w-80'} border-r border-border flex flex-col bg-sidebar h-full`}>
        {/* Header */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center justify-between mb-4">
            <Logo size="sm" />
            <div className="flex items-center gap-1">
              <AddContactDialog onContactAdded={fetchContacts} />
              <button 
                className="p-2 rounded-lg hover:bg-sidebar-accent transition-colors"
                title="New Chat"
              >
                <Edit className="w-5 h-5 text-sidebar-foreground" />
              </button>
              <button 
                onClick={onOpenSettings}
                className="p-2 rounded-lg hover:bg-sidebar-accent transition-colors"
                title="Settings"
              >
                <Settings className="w-5 h-5 text-sidebar-foreground" />
              </button>
              <button 
                onClick={handleLogout}
                className="p-2 rounded-lg hover:bg-sidebar-accent transition-colors text-destructive/70 hover:text-destructive"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "chats" | "contacts")} className="mb-4">
            <TabsList className="w-full bg-sidebar-accent">
              <TabsTrigger value="chats" className="flex-1 gap-2">
                <MessageCircle className="w-4 h-4" />
                Chats
              </TabsTrigger>
              <TabsTrigger value="contacts" className="flex-1 gap-2">
                <Users className="w-4 h-4" />
                Contacts
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={activeTab === "chats" ? "Search conversations..." : "Search contacts..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-sidebar-accent border-sidebar-border"
            />
          </div>
        </div>

        {/* Contact List */}
        <div className="flex-1 overflow-y-auto">
        {loading ? (
            <div className="p-6 text-center text-muted-foreground">
              <p>Loading your conversations...</p>
            </div>
          ) : activeTab === "chats" ? (
            // Chats Tab
            chatsWithMessages.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-muted-foreground">
                  {searchQuery 
                    ? "No conversations match your search." 
                    : "No chats yet 💬"}
                </p>
                {!searchQuery && (
                  <p className="text-sm text-muted-foreground/70 mt-2">
                    Start a secure conversation by selecting a contact.
                  </p>
                )}
              </div>
            ) : (
              chatsWithMessages.map((contact) => renderContactItem(contact, true))
            )
          ) : (
            // Contacts Tab
            allContacts.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-muted-foreground">
                  {searchQuery 
                    ? "No contacts match your search." 
                    : "No contacts yet 🔐"}
                </p>
                {!searchQuery && (
                  <p className="text-sm text-muted-foreground/70 mt-2">
                    Add a contact to start chatting securely.
                  </p>
                )}
              </div>
            ) : (
              allContacts.map((contact) => renderContactItem(contact, false))
            )
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Shield className="w-4 h-4 text-primary" />
            <span>End-to-end encrypted</span>
          </div>
          <p className="brand-signature mt-3 text-[9px]">A Product by VozLook Studios</p>
        </div>
      </div>

      {/* Call Dialog */}
      <CallDialog
        open={callOpen}
        onOpenChange={setCallOpen}
        contactName={callingContact}
        isVideo={isVideoCall}
      />

      {/* Contact Profile Dialog */}
      <ContactProfileDialog
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
        contact={selectedContactForProfile}
        onContactUpdated={fetchContacts}
      />
    </>
  );
};

export default ChatSidebar;
