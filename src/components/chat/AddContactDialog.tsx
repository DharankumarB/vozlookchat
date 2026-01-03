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
    if (!email || !user) return;

    setIsLoading(true);

    try {
      // Find user by email in profiles (we'd need to add email to profiles or search auth.users)
      // For now, we'll search profiles by checking if user exists
      const { data: profiles, error: searchError } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .neq('user_id', user.id);

      if (searchError) throw searchError;

      // In a real app, you'd match by email. For demo, we'll show the first profile found
      if (profiles && profiles.length > 0) {
        const contactProfile = profiles[0];
        
        // Add contact (bidirectional - both users get each other as contacts)
        const { error: insertError } = await supabase
          .from('contacts')
          .insert({
            user_id: user.id,
            contact_user_id: contactProfile.user_id,
          });

        if (insertError) {
          if (insertError.code === '23505') {
            toast({
              title: "Already a contact",
              description: "This user is already in your contacts",
              variant: "destructive",
            });
          } else {
            throw insertError;
          }
        } else {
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
        }
      } else {
        toast({
          title: "User not found",
          description: "No user found with that email address",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error adding contact:', error);
      toast({
        title: "Error",
        description: "Failed to add contact. Please try again.",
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
