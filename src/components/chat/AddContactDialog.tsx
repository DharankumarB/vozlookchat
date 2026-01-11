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
    const searchTerm = email.trim();
    if (!searchTerm || !user) return;

    setIsLoading(true);

    try {
      // Step 1: Search for user by email OR username using secure RPC function
      const { data: searchResults, error: searchError } = await supabase
        .rpc('search_user_by_email', { search_email: searchTerm });

      if (searchError) throw searchError;

      // Step 2: If user does NOT exist, show "User not found"
      if (!searchResults || searchResults.length === 0) {
        toast({
          title: "User not found",
          description: "We couldn't find anyone with that email or username. Please check and try again.",
          variant: "destructive",
        });
        return;
      }

      const contactProfile = searchResults[0];

      // Step 3: Check if user already exists in contacts
      const { data: existingContact } = await supabase
        .from('contacts')
        .select('id')
        .eq('user_id', user.id)
        .eq('contact_user_id', contactProfile.user_id)
        .maybeSingle();

      // Step 4: If user already in contacts, show "User already in contact"
      if (existingContact) {
        toast({
          title: "Already added",
          description: "This person is already in your contacts. You can find them in your contact list.",
          variant: "destructive",
        });
        return;
      }

      // Step 5: User exists and is NOT in contacts - add the contact
      const { error: insertError } = await supabase
        .from('contacts')
        .insert({
          user_id: user.id,
          contact_user_id: contactProfile.user_id,
        });

      if (insertError) throw insertError;

      // Also add reverse contact so the other user can chat back
      await supabase
        .from('contacts')
        .insert({
          user_id: contactProfile.user_id,
          contact_user_id: user.id,
        });

      toast({
        title: "Contact added",
        description: `${contactProfile.full_name || 'User'} has been added to your contacts`,
      });
      onContactAdded?.();
      setOpen(false);
      setEmail("");
    } catch (error) {
      console.error('Error adding contact:', error);
      toast({
        title: "Something went wrong",
        description: "Couldn't add contact right now. Please try again.",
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
              placeholder="Enter email address..."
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
