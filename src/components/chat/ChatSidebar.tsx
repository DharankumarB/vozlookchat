import { useState, useEffect } from "react";
import { Search, Settings, Edit, Shield, Phone, Video, LogOut, Users, MessageCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import Logo from "@/components/Logo";
import AddContactDialog from "./AddContactDialog";
import CallDialog from "./CallDialog";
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

  // Fetch contacts with their profiles and last messages
  useEffect(() => {
    if (!user) return;

    const fetchContacts = async () => {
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
              avatar_url: profile.avatar_url,
              status_message: profile.status_message,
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

    // Subscribe to new contacts to update list in real-time
    const contactsChannel = supabase
      .channel("sidebar-contacts")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "contacts",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchContacts(); // Refetch contacts when new one is added
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "contacts",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchContacts(); // Refetch contacts when one is deleted
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(messagesChannel);
      supabase.removeChannel(contactsChannel);
    };
  }, [user]);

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

  return (
    <>
      <div className="w-80 border-r border-border flex flex-col bg-sidebar h-full">
        {/* Header */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center justify-between mb-4">
            <Logo size="sm" />
            <div className="flex items-center gap-1">
              <AddContactDialog onContactAdded={() => {}} />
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

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search conversations..."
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
              <div className="p-4 text-center text-muted-foreground">
                {searchQuery ? "No contacts found" : "No contacts yet. Add someone to start chatting!"}
              </div>
            ) : (
              filteredContacts.map((contact) => {
                const displayName = getDisplayName(contact);
                return (
                  <div
                    key={contact.id}
                    className={`group w-full p-4 flex items-center gap-3 hover:bg-sidebar-accent transition-colors cursor-pointer ${
                      selectedChat === contact.contact_user_id ? "bg-sidebar-accent" : ""
                    }`}
                    onClick={() => onSelectChat(contact.contact_user_id, displayName)}
                  >
                    {/* Avatar */}
                    <div className="relative">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-sm font-medium text-foreground">
                        {getInitials(displayName)}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 text-left">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-foreground truncate">{displayName}</span>
                        <div className="flex items-center gap-1">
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
                          <span className="ml-2 px-2 py-0.5 text-xs font-medium bg-primary text-primary-foreground rounded-full">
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
            ) : filteredContacts.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground flex flex-col items-center gap-3">
                <Users className="w-12 h-12 text-muted-foreground/50" />
                <p>{searchQuery ? "No contacts found" : "No contacts yet"}</p>
                <p className="text-xs">Use the + button to add contacts</p>
              </div>
            ) : (
              <div className="p-2">
                <p className="px-2 py-1 text-xs text-muted-foreground uppercase tracking-wider">
                  All Contacts ({filteredContacts.length})
                </p>
                {filteredContacts.map((contact) => {
                  const displayName = getDisplayName(contact);
                  return (
                    <div
                      key={contact.id}
                      className="group p-3 flex items-center gap-3 hover:bg-sidebar-accent rounded-lg transition-colors cursor-pointer"
                      onClick={() => onSelectChat(contact.contact_user_id, displayName)}
                    >
                      {/* Avatar */}
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-sm font-medium text-foreground">
                        {getInitials(displayName)}
                      </div>

                      {/* Name and Status */}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground truncate">{displayName}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {contact.profile?.status_message || "Available"}
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectChat(contact.contact_user_id, displayName);
                          }}
                          className="p-2 rounded-lg hover:bg-primary/20 transition-colors"
                          title="Send Message"
                        >
                          <MessageCircle className="w-4 h-4 text-primary" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCall(displayName, false);
                          }}
                          className="p-2 rounded-lg hover:bg-primary/20 transition-colors"
                          title="Voice Call"
                        >
                          <Phone className="w-4 h-4 text-primary" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCall(displayName, true);
                          }}
                          className="p-2 rounded-lg hover:bg-primary/20 transition-colors"
                          title="Video Call"
                        >
                          <Video className="w-4 h-4 text-primary" />
                        </button>
                      </div>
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