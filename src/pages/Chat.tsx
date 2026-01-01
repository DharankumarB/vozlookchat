import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ChatSidebar from "@/components/chat/ChatSidebar";
import ChatWindow from "@/components/chat/ChatWindow";
import EmptyChat from "@/components/chat/EmptyChat";
import SettingsPanel from "@/components/chat/SettingsPanel";
import { useAuth } from "@/hooks/useAuth";

const Chat = () => {
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [selectedChatName, setSelectedChatName] = useState<string>("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login");
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-primary">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const handleSelectChat = (id: string, name: string) => {
    setSelectedChat(id);
    setSelectedChatName(name);
  };

  return (
    <div className="h-screen flex bg-background overflow-hidden">
      <ChatSidebar
        selectedChat={selectedChat}
        onSelectChat={handleSelectChat}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      
      {selectedChat ? (
        <ChatWindow chatId={selectedChat} contactName={selectedChatName} />
      ) : (
        <EmptyChat />
      )}

      <SettingsPanel 
        open={settingsOpen} 
        onOpenChange={setSettingsOpen} 
      />
    </div>
  );
};

export default Chat;
