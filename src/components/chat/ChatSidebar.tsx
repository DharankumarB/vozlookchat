import { useState, useEffect, useMemo } from "react";
import { Search, Settings, Shield, LogOut, Users, MessageCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import Logo from "@/components/Logo";
import AddContactDialog from "./AddContactDialog";
import CallDialog from "./CallDialog";
import ContactActions from "./ContactActions";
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
    username: string | null;
    avatar_url: string | null;
    status_message: string | null;
    is_online: boolean;
    last_seen: string | null;
  };
  lastMessage?: string;
  lastMessageTime?: string;
  unread: number;
}

interface ChatSidebarProps {
  selectedChat: string | null;
  onSelectChat: (id: string, name: string) => void;
  onOpenSettings: () => void;
}

const ChatSidebar = ({ selectedChat, onSelectChat, onOpenSettings }: ChatSidebarProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [callOpen, setCallOpen] = useState(false);
  const [callingContact, setCallingContact] = useState("");
  const [isVideoCall, setIsVideoCall] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const fetchContacts = async () => {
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

    const { data: profilesData } = await supabase
      .from("profiles")
      .select("*")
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
            username: profile.username,
            avatar_url: profile.avatar_url,
            status_message: profile.status_message,
            is_online: profile.is_online || false,
            last_seen: profile.last_seen,
          } : undefined,
          lastMessage: lastMessageData?.content,
          lastMessageTime: lastMessageData?.created_at,
          unread: unreadCount || 0,
        };
      })
    );

    setContacts(contactsWithDetails);
    setLoading(false);
  };

  // Update current user's online status
  useEffect(() => {
    if (!user) return;

    const updateOnlineStatus = async (isOnline: boolean) => {
      await supabase
        .from("profiles")
        .update({ 
          is_online: isOnline, 
          last_seen: new Date().toISOString() 
        })
        .eq("user_id", user.id);
    };

    // Set online when component mounts
    updateOnlineStatus(true);

    // Set offline when page unloads
    const handleBeforeUnload = () => {
      updateOnlineStatus(false);
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    // Set offline when visibility changes
    const handleVisibilityChange = () => {
      updateOnlineStatus(!document.hidden);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      updateOnlineStatus(false);
    };
  }, [user]);

  // Fetch contacts with their profiles and last messages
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
          fetchContacts();
        }
      )
      .subscribe();

    // Subscribe to contacts changes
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
          fetchContacts();
        }
      )
      .subscribe();

    // Subscribe to profile updates for online status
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
          fetchContacts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(messagesChannel);
      supabase.removeChannel(contactsChannel);
      supabase.removeChannel(profilesChannel);
    };
  }, [user]);

  const getDisplayName = (contact: Contact) => {
    return contact.nickname || contact.profile?.full_name || contact.profile?.username || "Unknown User";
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

  const formatLastSeen = (lastSeen?: string | null) => {
    if (!lastSeen) return "Unknown";
    const date = new Date(lastSeen);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString();
  };

  // Filter and sort contacts
  const filteredContacts = useMemo(() => {
    const filtered = contacts.filter((contact) =>
      getDisplayName(contact).toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Sort: online first, then by recent activity
    return filtered.sort((a, b) => {
      // Online users first
      const aOnline = a.profile?.is_online ? 1 : 0;
      const bOnline = b.profile?.is_online ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;

      // Then by last message time
      if (a.lastMessageTime && b.lastMessageTime) {
        return new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime();
      }
      if (a.lastMessageTime) return -1;
      if (b.lastMessageTime) return 1;

      // Then alphabetically
      return getDisplayName(a).localeCompare(getDisplayName(b));
    });
  }, [contacts, searchQuery]);

  // Contacts sorted alphabetically for Contacts tab
  const sortedContactsAlphabetically = useMemo(() => {
    const filtered = contacts.filter((contact) =>
      getDisplayName(contact).toLowerCase().includes(searchQuery.toLowerCase())
    );
    return filtered.sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)));
  }, [contacts, searchQuery]);

  const handleCall = (name: string, video: boolean = false) => {
    setCallingContact(name);
    setIsVideoCall(video);
    setCallOpen(true);
  };

  const handleLogout = async () => {
    // Set offline before logging out
    if (user) {
      await supabase
        .from("profiles")
        .update({ is_online: false, last_seen: new Date().toISOString() })
        .eq("user_id", user.id);
    }
    await signOut();
    toast({
      title: "Logged out",
      description: "You have been securely logged out",
    });
    navigate("/");
  };

  return (
    <>
      <div className="w-80 border-r border-border flex flex-col bg-sidebar h-full">
        {/* Header */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center justify-between mb-4">
            <Logo size="sm" />
            <div className="flex items-center gap-1">
              <AddContactDialog onContactAdded={fetchContacts} />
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

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search contacts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-sidebar-accent border-sidebar-border"
            />
          </div>
        </div>

        {/* Tabs for Chats and Contacts */}
        <Tabs defaultValue="chats" className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="mx-4 mt-2 grid w-auto grid-cols-2 bg-sidebar-accent">
            <TabsTrigger value="chats" className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4" />
              Chats
            </TabsTrigger>
            <TabsTrigger value="contacts" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Contacts ({contacts.length})
            </TabsTrigger>
          </TabsList>

          {/* Chats Tab */}
          <TabsContent value="chats" className="flex-1 overflow-y-auto m-0 mt-2">
            {loading ? (
              <div className="p-4 text-center text-muted-foreground">
                Loading contacts...
              </div>
            ) : filteredContacts.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground flex flex-col items-center gap-3">
                <MessageCircle className="w-12 h-12 text-muted-foreground/50" />
                <p className="font-medium">{searchQuery ? "No contacts found" : "No contacts yet"}</p>
                <p className="text-xs">Add a contact to start chatting!</p>
              </div>
            ) : (
              filteredContacts.map((contact) => {
                const displayName = getDisplayName(contact);
                const isOnline = contact.profile?.is_online;
                return (
                  <div
                    key={contact.id}
                    className={`group w-full p-4 flex items-center gap-3 hover:bg-sidebar-accent transition-colors cursor-pointer ${
                      selectedChat === contact.contact_user_id ? "bg-sidebar-accent" : ""
                    }`}
                    onClick={() => onSelectChat(contact.contact_user_id, displayName)}
                  >
                    {/* Avatar with online indicator */}
                    <div className="relative">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-sm font-medium text-foreground">
                        {getInitials(displayName)}
                      </div>
                      <div 
                        className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-sidebar ${
                          isOnline ? "bg-online" : "bg-muted-foreground"
                        }`} 
                        title={isOnline ? "Online" : `Last seen ${formatLastSeen(contact.profile?.last_seen)}`}
                      />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 text-left">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-foreground truncate">{displayName}</span>
                          {isOnline && (
                            <span className="text-xs text-online flex-shrink-0">Online</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <ContactActions
                            contactUserId={contact.contact_user_id}
                            contactName={displayName}
                            onRemoved={fetchContacts}
                            onBlocked={fetchContacts}
                            onMessage={() => onSelectChat(contact.contact_user_id, displayName)}
                            onVoiceCall={() => handleCall(displayName, false)}
                            onVideoCall={() => handleCall(displayName, true)}
                          />
                          <span className="text-xs text-muted-foreground">
                            {formatTime(contact.lastMessageTime)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground truncate">
                          {contact.lastMessage || "No messages yet"}
                        </p>
                        {contact.unread > 0 && (
                          <span className="ml-2 px-2 py-0.5 text-xs font-medium bg-primary text-primary-foreground rounded-full flex-shrink-0">
                            {contact.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </TabsContent>

          {/* Contacts Tab */}
          <TabsContent value="contacts" className="flex-1 overflow-y-auto m-0 mt-2">
            {loading ? (
              <div className="p-4 text-center text-muted-foreground">
                Loading contacts...
              </div>
            ) : sortedContactsAlphabetically.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground flex flex-col items-center gap-3">
                <Users className="w-12 h-12 text-muted-foreground/50" />
                <p className="font-medium">{searchQuery ? "No contacts found" : "No contacts yet"}</p>
                <p className="text-xs">Use the + button to add contacts</p>
              </div>
            ) : (
              <div className="p-2">
                <p className="px-2 py-1 text-xs text-muted-foreground uppercase tracking-wider">
                  All Contacts ({sortedContactsAlphabetically.length})
                </p>
                {sortedContactsAlphabetically.map((contact) => {
                  const displayName = getDisplayName(contact);
                  const isOnline = contact.profile?.is_online;
                  return (
                    <div
                      key={contact.id}
                      className="group p-3 flex items-center gap-3 hover:bg-sidebar-accent rounded-lg transition-colors cursor-pointer"
                      onClick={() => onSelectChat(contact.contact_user_id, displayName)}
                    >
                      {/* Avatar with online indicator */}
                      <div className="relative">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-sm font-medium text-foreground">
                          {getInitials(displayName)}
                        </div>
                        <div 
                          className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-sidebar ${
                            isOnline ? "bg-online" : "bg-muted-foreground"
                          }`} 
                        />
                      </div>

                      {/* Name and Status */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-foreground truncate">{displayName}</p>
                          {isOnline && (
                            <span className="text-xs text-online">Online</span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {isOnline 
                            ? (contact.profile?.status_message || "Available")
                            : `Last seen ${formatLastSeen(contact.profile?.last_seen)}`
                          }
                        </p>
                      </div>

                      {/* Actions */}
                      <ContactActions
                        contactUserId={contact.contact_user_id}
                        contactName={displayName}
                        onRemoved={fetchContacts}
                        onBlocked={fetchContacts}
                        onMessage={() => onSelectChat(contact.contact_user_id, displayName)}
                        onVoiceCall={() => handleCall(displayName, false)}
                        onVideoCall={() => handleCall(displayName, true)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Footer */}
        <div className="p-4 border-t border-border">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Shield className="w-4 h-4 text-primary" />
            <span>End-to-end encrypted</span>
          </div>
        </div>
      </div>

      {/* Call Dialog */}
      <CallDialog
        open={callOpen}
        onOpenChange={setCallOpen}
        contactName={callingContact}
        isVideo={isVideoCall}
      />
    </>
  );
};

export default ChatSidebar;
