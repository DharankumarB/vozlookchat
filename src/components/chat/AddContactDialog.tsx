import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserPlus, Mail, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

interface AddContactDialogProps {
  onContactAdded?: () => void;
}

const AddContactDialog = ({ onContactAdded }: AddContactDialogProps) => {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  const handleAddContact = async () => {
    const searchTermRaw = email.trim();
    if (!searchTermRaw || !user) return;

    const searchTerm = searchTermRaw.toLowerCase();

    // Basic validation to avoid noisy backend calls
    if (searchTerm.length < 3 || searchTerm.length > 255) {
      toast({
        title: "User not found",
        description: "Please enter a valid email or username.",
        variant: "destructive",
      });
      return;
    }

    // Self-contact prevention (by email if available)
    const currentEmail = (user.email || "").toLowerCase();
    if (currentEmail && searchTerm === currentEmail) {
      toast({
        title: "You cannot add yourself as a contact",
        description: "Try adding a different user.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      // Fetch current user's username once to block self-add by username
      const { data: myProfile, error: myProfileError } = await supabase
        .from("profiles")
        .select("username")
        .eq("user_id", user.id)
        .maybeSingle();

      if (myProfileError) {
        // Non-fatal: we can still proceed, but keep errors user-friendly
        console.warn("Unable to load current profile:", myProfileError);
      }

      const myUsername = (myProfile?.username || "").toLowerCase();
      if (myUsername && searchTerm === myUsername) {
        toast({
          title: "You cannot add yourself as a contact",
          description: "Try adding a different user.",
          variant: "destructive",
        });
        return;
      }

      // Step 1: Search for user by email OR username using secure RPC
      const { data: searchResults, error: searchError } = await supabase.rpc(
        "search_user_by_email",
        { search_email: searchTermRaw }
      );

      if (searchError) {
        // Rate limit or backend error
        console.error("Search error:", searchError);
        toast({
          title: "Unable to add contact. Please try again.",
          description: "We couldn't verify that user right now.",
          variant: "destructive",
        });
        return;
      }

      // Step 2: If user does NOT exist
      if (!searchResults || searchResults.length === 0) {
        toast({
          title: "User not found",
          description: "We couldn't find that user. Please check and try again.",
          variant: "destructive",
        });
        return;
      }

      const contactProfile = searchResults[0];

      // Safety: block self-add by id
      if (contactProfile.user_id === user.id) {
        toast({
          title: "You cannot add yourself as a contact",
          description: "Try adding a different user.",
          variant: "destructive",
        });
        return;
      }

      // Step 3: Prevent duplicates (client-side check)
      const { data: existingContact, error: existingError } = await supabase
        .from("contacts")
        .select("id")
        .eq("user_id", user.id)
        .eq("contact_user_id", contactProfile.user_id)
        .maybeSingle();

      if (existingError) {
        console.error("Duplicate check failed:", existingError);
        toast({
          title: "Unable to add contact. Please try again.",
          description: "We couldn't check your contacts right now.",
          variant: "destructive",
        });
        return;
      }

      if (existingContact) {
        toast({
          title: "User already in contacts",
          description: "This person is already in your contacts.",
          variant: "destructive",
        });
        return;
      }

      // Step 4: Create contact relationship (current user -> contact)
      const { error: insertError } = await supabase.from("contacts").insert({
        user_id: user.id,
        contact_user_id: contactProfile.user_id,
      });

      if (insertError) {
        console.error("Insert error:", insertError);
        toast({
          title: "Unable to add contact. Please try again.",
          description: "The contact could not be added.",
          variant: "destructive",
        });
        return;
      }

      // IMPORTANT: Do not attempt bidirectional insertion here.
      // Each user must add the other user to their own contacts to enable messaging.

      const matchTypeLabel = contactProfile.match_type === 'email' ? 'email' : 'username';
      toast({
        title: "Contact added",
        description: `${contactProfile.full_name || contactProfile.username || "User"} was found by ${matchTypeLabel} and added to your contacts.`,
      });

      onContactAdded?.();
      setOpen(false);
      setEmail("");
    } catch (error) {
      console.error("Error adding contact:", error);
      toast({
        title: "Unable to add contact. Please try again.",
        description: "Something went wrong while adding this contact.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Enter email or username..."
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              className="flex-1"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button 
              variant="hero" 
              className="flex-1"
              onClick={handleAddContact}
              disabled={!email || isLoading}
            >
              {isLoading ? (
                <>
                  <Search className="w-4 h-4 mr-2 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add Contact
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AddContactDialog;
