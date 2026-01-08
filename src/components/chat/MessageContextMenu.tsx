import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Trash2 } from "lucide-react";

interface MessageContextMenuProps {
  children: React.ReactNode;
  onDeleteForMe: () => void;
  onDeleteForChat: () => void;
  isSender: boolean;
}

const MessageContextMenu = ({
  children,
  onDeleteForMe,
  onDeleteForChat,
  isSender,
}: MessageContextMenuProps) => {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="min-w-[160px]">
        <ContextMenuItem onClick={onDeleteForMe} className="text-destructive">
          <Trash2 className="w-4 h-4 mr-2" />
          Delete for me
        </ContextMenuItem>
        {isSender && (
          <ContextMenuItem onClick={onDeleteForChat} className="text-destructive">
            <Trash2 className="w-4 h-4 mr-2" />
            Delete for this chat
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
};

export default MessageContextMenu;
