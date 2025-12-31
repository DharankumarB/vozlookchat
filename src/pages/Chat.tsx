import { useState } from "react";
import ChatSidebar from "@/components/chat/ChatSidebar";
import ChatWindow from "@/components/chat/ChatWindow";
import EmptyChat from "@/components/chat/EmptyChat";
import SettingsPanel from "@/components/chat/SettingsPanel";

const Chat = () => {
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="h-screen flex bg-background overflow-hidden">
      {/* Sidebar */}
      <ChatSidebar
        selectedChat={selectedChat}
        onSelectChat={setSelectedChat}
        onOpenSettings={() => setShowSettings(true)}
      />

      {/* Main Chat Area */}
      {selectedChat ? (
        <ChatWindow chatId={selectedChat} />
      ) : (
        <EmptyChat />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsPanel onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
};

export default Chat;
