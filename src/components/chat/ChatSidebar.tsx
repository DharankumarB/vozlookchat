import { useState } from "react";
import { Search, Settings, Edit, Shield, Phone, Video, LogOut } from "lucide-react";
import { Input } from "@/components/ui/input";
import Logo from "@/components/Logo";
import AddContactDialog from "./AddContactDialog";
import CallDialog from "./CallDialog";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

interface Chat {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  time: string;
  unread: number;
  online: boolean;
}

const mockChats: Chat[] = [
  {
    id: "1",
    name: "Alice Chen",
    avatar: "AC",
    lastMessage: "The files are encrypted and ready",
    time: "2m",
    unread: 3,
    online: true,
  },
  {
    id: "2",
    name: "Bob Martinez",
    avatar: "BM",
    lastMessage: "Got it, thanks!",
    time: "15m",
    unread: 0,
    online: true,
  },
  {
    id: "3",
    name: "Security Team",
    avatar: "ST",
    lastMessage: "New protocol update deployed",
    time: "1h",
    unread: 1,
    online: false,
  },
  {
    id: "4",
    name: "David Kim",
    avatar: "DK",
    lastMessage: "Let's discuss tomorrow",
    time: "3h",
    unread: 0,
    online: false,
  },
  {
    id: "5",
    name: "Emma Wilson",
    avatar: "EW",
    lastMessage: "🔒 Voice message",
    time: "1d",
    unread: 0,
    online: true,
  },
];

interface ChatSidebarProps {
  selectedChat: string | null;
  onSelectChat: (id: string) => void;
  onOpenSettings: () => void;
}

const ChatSidebar = ({ selectedChat, onSelectChat, onOpenSettings }: ChatSidebarProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [callOpen, setCallOpen] = useState(false);
  const [callingContact, setCallingContact] = useState("");
  const [isVideoCall, setIsVideoCall] = useState(false);
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const filteredChats = mockChats.filter((chat) =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase())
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
              <AddContactDialog />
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

        {/* Chat List */}
        <div className="flex-1 overflow-y-auto">
          {filteredChats.map((chat) => (
            <div
              key={chat.id}
              className={`group w-full p-4 flex items-center gap-3 hover:bg-sidebar-accent transition-colors cursor-pointer ${
                selectedChat === chat.id ? "bg-sidebar-accent" : ""
              }`}
              onClick={() => onSelectChat(chat.id)}
            >
              {/* Avatar */}
              <div className="relative">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-sm font-medium text-foreground">
                  {chat.avatar}
                </div>
                {chat.online && (
                  <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-online rounded-full border-2 border-sidebar" />
                )}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-foreground truncate">{chat.name}</span>
                  <div className="flex items-center gap-1">
                    {/* Call buttons - show on hover */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCall(chat.name, false);
                      }}
                      className="p-1.5 rounded-lg hover:bg-primary/20 transition-colors opacity-0 group-hover:opacity-100"
                      title="Voice Call"
                    >
                      <Phone className="w-4 h-4 text-primary" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCall(chat.name, true);
                      }}
                      className="p-1.5 rounded-lg hover:bg-primary/20 transition-colors opacity-0 group-hover:opacity-100"
                      title="Video Call"
                    >
                      <Video className="w-4 h-4 text-primary" />
                    </button>
                    <span className="text-xs text-muted-foreground">{chat.time}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground truncate">{chat.lastMessage}</p>
                  {chat.unread > 0 && (
                    <span className="ml-2 px-2 py-0.5 text-xs font-medium bg-primary text-primary-foreground rounded-full">
                      {chat.unread}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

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
