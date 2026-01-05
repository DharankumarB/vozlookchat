import { useState } from "react";
import {
  User,
  Mail,
  MessageCircle,
  Edit2,
  UserX,
  Ban,
  Clock,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import EditNicknameDialog from "./EditNicknameDialog";

interface ContactProfile {
  id: string;
  contact_user_id: string;
  nickname: string | null;
  profile?: {
    full_name: string | null;
    avatar_url: string | null;
    status_message: string | null;
    email?: string | null;
    username?: string | null;
    is_online?: boolean;
    last_seen?: string | null;
  };
}

interface ContactProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact: ContactProfile | null;
  onContactUpdated: () => void;
}

const ContactProfileDialog = ({
  open,
  onOpenChange,
  contact,
  onContactUpdated,
}: ContactProfileDialogProps) => {
  const [editNicknameOpen, setEditNicknameOpen] = useState(false);
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  if (!contact) return null;

  const displayName = contact.nickname || contact.profile?.full_name || "Unknown User";
  const originalName = contact.profile?.full_name || "Unknown User";

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const formatLastSeen = (dateString?: string | null) => {
    if (!dateString) return "Unknown";
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} minutes ago`;
    if (diffHours < 24) return `${diffHours} hours ago`;
    return `${diffDays} days ago`;
  };

  const handleRemoveContact = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      const { error } = await supabase
        .from("contacts")
        .delete()
        .eq("user_id", user.id)
        .eq("contact_user_id", contact.contact_user_id);

      if (error) throw error;

      toast({
        title: "Contact removed",
        description: `${displayName} has been removed from your contacts`,
      });

      onContactUpdated();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to remove contact",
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
      // Add to blocked contacts
      const { error: blockError } = await supabase
        .from("blocked_contacts")
        .insert({
          user_id: user.id,
          blocked_user_id: contact.contact_user_id,
        });

      if (blockError) throw blockError;

      // Remove from contacts
      await supabase
        .from("contacts")
        .delete()
        .eq("user_id", user.id)
        .eq("contact_user_id", contact.contact_user_id);

      toast({
        title: "Contact blocked",
        description: `${displayName} has been blocked and removed from your contacts`,
      });

      onContactUpdated();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to block contact",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setBlockDialogOpen(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-sm bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Contact Profile</DialogTitle>
          </DialogHeader>

          <div className="space-y-6 pt-2">
            {/* Avatar and Name */}
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 flex items-center justify-center text-2xl font-bold text-foreground mb-3">
                {contact.profile?.avatar_url ? (
                  <img
                    src={contact.profile.avatar_url}
                    alt={displayName}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  getInitials(displayName)
                )}
              </div>
              <h3 className="text-xl font-semibold text-foreground">{displayName}</h3>
              {contact.nickname && (
                <p className="text-sm text-muted-foreground">
                  ({originalName})
                </p>
              )}
              {contact.profile?.username && (
                <p className="text-sm text-primary">@{contact.profile.username}</p>
              )}
              <p className="text-sm text-muted-foreground mt-1">
                {contact.profile?.status_message || "Available"}
              </p>

              {/* Online Status */}
              <div className="flex items-center gap-2 mt-2">
                {contact.profile?.is_online ? (
                  <span className="flex items-center gap-1 text-xs text-green-500">
                    <span className="w-2 h-2 bg-green-500 rounded-full" />
                    Online
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    Last seen {formatLastSeen(contact.profile?.last_seen)}
                  </span>
                )}
              </div>
            </div>

            {/* Contact Info */}
            <div className="space-y-3">
              {contact.profile?.email && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30">
                  <Mail className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Email</p>
                    <p className="text-sm text-foreground">{contact.profile.email}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => setEditNicknameOpen(true)}
              >
                <Edit2 className="w-4 h-4 mr-2" />
                Edit Nickname
              </Button>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button
                  variant="outline"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                  onClick={() => setRemoveDialogOpen(true)}
                >
                  <UserX className="w-4 h-4 mr-2" />
                  Remove
                </Button>
                <Button
                  variant="outline"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                  onClick={() => setBlockDialogOpen(true)}
                >
                  <Ban className="w-4 h-4 mr-2" />
                  Block
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Nickname Dialog */}
      <EditNicknameDialog
        open={editNicknameOpen}
        onOpenChange={setEditNicknameOpen}
        contactId={contact.id}
        currentNickname={contact.nickname}
        originalName={originalName}
        onNicknameUpdated={onContactUpdated}
      />

      {/* Remove Confirmation Dialog */}
      <AlertDialog open={removeDialogOpen} onOpenChange={setRemoveDialogOpen}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">Remove Contact</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {displayName} from your contacts?
              You won't be able to message them until you add them again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleRemoveContact}
              disabled={isLoading}
            >
              {isLoading ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Block Confirmation Dialog */}
      <AlertDialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">Block Contact</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to block {displayName}? They won't be able to
              send you messages and will be removed from your contacts.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleBlockContact}
              disabled={isLoading}
            >
              {isLoading ? "Blocking..." : "Block"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ContactProfileDialog;
