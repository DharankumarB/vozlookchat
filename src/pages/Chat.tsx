import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ChatSidebar from "@/components/chat/ChatSidebar";
import ChatWindow from "@/components/chat/ChatWindow";
import EmptyChat from "@/components/chat/EmptyChat";
import SettingsPanel from "@/components/chat/SettingsPanel";
import Logo from "@/components/Logo";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePresence } from "@/hooks/usePresence";

const Chat = () => {
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [selectedChatName, setSelectedChatName] = useState<string>("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  
  // Track user presence (online/offline status)
  usePresence({ userId: user?.id });

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login");
    }
  }, [user, loading, navigate]);

  // On mobile/tablet, when a chat is selected, hide sidebar
  useEffect(() => {
    if (isMobile && selectedChat) {
      setShowSidebar(false);
    }
  }, [isMobile, selectedChat]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3" role="status" aria-live="polite">
        <Logo size="md" />
        <span className="text-sm text-muted-foreground">Preparing your secure space...</span>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const handleSelectChat = (id: string, name: string) => {
    setSelectedChat(id);
    setSelectedChatName(name);
    if (isMobile) {
      setShowSidebar(false);
    }
  };

  const handleBackToSidebar = () => {
    setShowSidebar(true);
    if (isMobile) {
      setSelectedChat(null);
    }
  };

  return (
    <div className="h-screen flex bg-background overflow-hidden">
      {/* Sidebar - hidden on mobile when chat is open */}
      {(!isMobile || showSidebar) && (
        <ChatSidebar
          selectedChat={selectedChat}
          onSelectChat={handleSelectChat}
          onOpenSettings={() => setSettingsOpen(true)}
          isMobile={isMobile}
        />
      )}
      
      {/* Chat Window - full width on mobile */}
      {(!isMobile || !showSidebar) && (
        <>
          {selectedChat ? (
            <ChatWindow 
              chatId={selectedChat} 
              contactName={selectedChatName}
              onBack={isMobile ? handleBackToSidebar : undefined}
            />
          ) : (
            <EmptyChat />
          )}
        </>
      )}

      <SettingsPanel 
        open={settingsOpen} 
        onOpenChange={setSettingsOpen} 
      />
    </div>
  );
};

export default Chat;
