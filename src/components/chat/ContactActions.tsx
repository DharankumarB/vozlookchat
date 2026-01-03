import { useState } from "react";
import { MoreVertical, UserMinus, Ban, MessageCircle, Phone, Video } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

interface ContactActionsProps {
  contactUserId: string;
  contactName: string;
  onRemoved?: () => void;
  onBlocked?: () => void;
  onMessage?: () => void;
  onVoiceCall?: () => void;
  onVideoCall?: () => void;
}

const ContactActions = ({
  contactUserId,
  contactName,
  onRemoved,
  onBlocked,
  onMessage,
  onVoiceCall,
  onVideoCall,
}: ContactActionsProps) => {
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  const handleRemoveContact = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      // Remove from both sides
      await supabase
        .from("contacts")
        .delete()
        .eq("user_id", user.id)
        .eq("contact_user_id", contactUserId);

      await supabase
        .from("contacts")
        .delete()
        .eq("user_id", contactUserId)
        .eq("contact_user_id", user.id);

      toast({
        title: "Contact removed",
        description: `${contactName} has been removed from your contacts`,
      });
      onRemoved?.();
    } catch (error) {
      console.error("Error removing contact:", error);
      toast({
        title: "Error",
        description: "Failed to remove contact",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setRemoveDialogOpen(false);
    }
  };

  const handleBlockContact = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      // First remove from contacts
      await supabase
        .from("contacts")
        .delete()
        .eq("user_id", user.id)
        .eq("contact_user_id", contactUserId);

      await supabase
        .from("contacts")
        .delete()
        .eq("user_id", contactUserId)
        .eq("contact_user_id", user.id);

      // Then add to blocked
      await supabase
        .from("blocked_contacts")
        .insert({
          user_id: user.id,
          blocked_user_id: contactUserId,
        });

      toast({
        title: "Contact blocked",
        description: `${contactName} has been blocked`,
      });
      onBlocked?.();
    } catch (error) {
      console.error("Error blocking contact:", error);
      toast({
        title: "Error",
        description: "Failed to block contact",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setBlockDialogOpen(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className="p-1.5 rounded-lg hover:bg-muted transition-colors opacity-0 group-hover:opacity-100"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreVertical className="w-4 h-4 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={onMessage}>
            <MessageCircle className="w-4 h-4 mr-2" />
            Send Message
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onVoiceCall}>
            <Phone className="w-4 h-4 mr-2" />
            Voice Call
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onVideoCall}>
            <Video className="w-4 h-4 mr-2" />
            Video Call
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              setRemoveDialogOpen(true);
            }}
            className="text-destructive focus:text-destructive"
          >
            <UserMinus className="w-4 h-4 mr-2" />
            Remove Contact
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              setBlockDialogOpen(true);
            }}
            className="text-destructive focus:text-destructive"
          >
            <Ban className="w-4 h-4 mr-2" />
            Block Contact
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Remove Contact Dialog */}
      <AlertDialog open={removeDialogOpen} onOpenChange={setRemoveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Contact</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {contactName} from your contacts?
              You will no longer be able to message each other.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveContact}
              disabled={isLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isLoading ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Block Contact Dialog */}
      <AlertDialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Block Contact</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to block {contactName}? They will be removed
              from your contacts and will not be able to message you.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBlockContact}
              disabled={isLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isLoading ? "Blocking..." : "Block"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ContactActions;
