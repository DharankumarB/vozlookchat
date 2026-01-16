import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UserPlus, Mail, Search, AtSign, User, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

interface FoundUser {
  user_id: string;
  full_name: string | null;
  username: string | null;
  match_type: string;
  avatar_url?: string | null;
}

interface AddContactDialogProps {
  onContactAdded?: () => void;
}

const AddContactDialog = ({ onContactAdded }: AddContactDialogProps) => {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [foundUser, setFoundUser] = useState<FoundUser | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  const handleSearch = async () => {
    const searchTermRaw = email.trim();
    if (!searchTermRaw || !user) return;

    const searchTerm = searchTermRaw.toLowerCase();
    setFoundUser(null);

    if (searchTerm.length < 3 || searchTerm.length > 255) {
      toast({
        title: "Invalid input",
        description: "Please enter a valid email or username (at least 3 characters).",
        variant: "destructive",
      });
      return;
    }

    const currentEmail = (user.email || "").toLowerCase();
    if (currentEmail && searchTerm === currentEmail) {
      toast({
        title: "You cannot add yourself",
        description: "Try searching for a different user.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const { data: myProfile } = await supabase
        .from("profiles")
        .select("username")
        .eq("user_id", user.id)
        .maybeSingle();

      const myUsername = (myProfile?.username || "").toLowerCase();
      if (myUsername && searchTerm === myUsername) {
        toast({
          title: "You cannot add yourself",
          description: "Try searching for a different user.",
          variant: "destructive",
        });
        return;
      }

      const { data: searchResults, error: searchError } = await supabase.rpc(
        "search_user_by_email",
        { search_email: searchTermRaw }
      );

      if (searchError) {
        console.error("Search error:", searchError);
        toast({
          title: "Search failed",
          description: "Unable to search. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (!searchResults || searchResults.length === 0) {
        toast({
          title: "User not found",
          description: "No user found with that email or username.",
          variant: "destructive",
        });
        return;
      }

      const contactProfile = searchResults[0];

      if (contactProfile.user_id === user.id) {
        toast({
          title: "You cannot add yourself",
          description: "Try searching for a different user.",
          variant: "destructive",
        });
        return;
      }

      // Check if already a contact
      const { data: existingContact } = await supabase
        .from("contacts")
        .select("id")
        .eq("user_id", user.id)
        .eq("contact_user_id", contactProfile.user_id)
        .maybeSingle();

      if (existingContact) {
        toast({
          title: "Already in contacts",
          description: "This person is already in your contacts.",
          variant: "destructive",
        });
        return;
      }

      // Fetch avatar for preview
      const { data: profileData } = await supabase
        .from("profiles")
        .select("avatar_url")
        .eq("user_id", contactProfile.user_id)
        .maybeSingle();

      setFoundUser({
        ...contactProfile,
        avatar_url: profileData?.avatar_url,
      });
    } catch (error) {
      console.error("Error searching:", error);
      toast({
        title: "Search failed",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddContact = async () => {
    if (!foundUser || !user) return;

    setIsAdding(true);

    try {
      const { error: insertError } = await supabase.from("contacts").insert({
        user_id: user.id,
        contact_user_id: foundUser.user_id,
      });

      if (insertError) {
        console.error("Insert error:", insertError);
        toast({
          title: "Failed to add contact",
          description: "The contact could not be added.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Contact added",
        description: `${foundUser.full_name || foundUser.username || "User"} has been added to your contacts.`,
      });

      onContactAdded?.();
      setOpen(false);
      setEmail("");
      setFoundUser(null);
    } catch (error) {
      console.error("Error adding contact:", error);
      toast({
        title: "Failed to add contact",
        description: "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setIsAdding(false);
    }
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setEmail("");
      setFoundUser(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button className="p-2 rounded-lg hover:bg-sidebar-accent transition-colors" title="Add Contact">
          <UserPlus className="w-5 h-5 text-sidebar-foreground" />
        </button>
      </DialogTrigger>
      <DialogContent className="bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Add New Contact</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          {/* Search Input */}
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Enter email or username..."
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFoundUser(null);
              }}
              onKeyDown={(e) => e.key === 'Enter' && !foundUser && handleSearch()}
              className="pl-10"
            />
          </div>

          {/* Found User Preview */}
          {foundUser && (
            <div className="p-4 rounded-lg bg-secondary/50 border border-border space-y-3">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={foundUser.avatar_url || undefined} />
                  <AvatarFallback className="bg-primary/20 text-primary">
                    {(foundUser.full_name || foundUser.username || "U")[0].toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground truncate">
                    {foundUser.full_name || "Unknown"}
                  </p>
                  {foundUser.username && (
                    <p className="text-sm text-muted-foreground truncate">
                      @{foundUser.username}
                    </p>
                  )}
                </div>
              </div>
              
              {/* Match Type Badge */}
              <div className="flex items-center gap-2 text-sm">
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/10 text-primary">
                  {foundUser.match_type === 'email' ? (
                    <>
                      <Mail className="w-3.5 h-3.5" />
                      <span>Found by email</span>
                    </>
                  ) : (
                    <>
                      <AtSign className="w-3.5 h-3.5" />
                      <span>Found by username</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              className="flex-1"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            
            {!foundUser ? (
              <Button 
                variant="hero" 
                className="flex-1"
                onClick={handleSearch}
                disabled={!email || isLoading}
              >
                {isLoading ? (
                  <>
                    <Search className="w-4 h-4 mr-2 animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 mr-2" />
                    Search
                  </>
                )}
              </Button>
            ) : (
              <Button 
                variant="hero" 
                className="flex-1"
                onClick={handleAddContact}
                disabled={isAdding}
              >
                {isAdding ? (
                  <>
                    <Search className="w-4 h-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Add Contact
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AddContactDialog;
