import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserPlus, Search, Loader2, AtSign, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

interface AddContactDialogProps {
  onContactAdded?: () => void;
}

const AddContactDialog = ({ onContactAdded }: AddContactDialogProps) => {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [searchType, setSearchType] = useState<"username" | "email">("username");
  const { user } = useAuth();
  const { toast } = useToast();

  const handleAddContact = async () => {
    if (!searchValue.trim() || !user) return;

    setIsLoading(true);

    try {
      // Search for user by username or email
      let query = supabase
        .from('profiles')
        .select('user_id, full_name, username, email, avatar_url')
        .neq('user_id', user.id);

      if (searchType === "username") {
        query = query.ilike('username', searchValue.trim());
      } else {
        query = query.ilike('email', searchValue.trim());
      }

      const { data: profiles, error: searchError } = await query.limit(1).maybeSingle();

      if (searchError) throw searchError;

      if (profiles) {
        // Check if already a contact
        const { data: existingContact } = await supabase
          .from('contacts')
          .select('id')
          .eq('user_id', user.id)
          .eq('contact_user_id', profiles.user_id)
          .maybeSingle();

        if (existingContact) {
          toast({
            title: "Already a contact",
            description: "This user is already in your contacts",
            variant: "destructive",
          });
          setIsLoading(false);
          return;
        }

        // Check if blocked
        const { data: blockedContact } = await supabase
          .from('blocked_contacts')
          .select('id')
          .or(`and(user_id.eq.${user.id},blocked_user_id.eq.${profiles.user_id}),and(user_id.eq.${profiles.user_id},blocked_user_id.eq.${user.id})`)
          .maybeSingle();

        if (blockedContact) {
          toast({
            title: "Cannot add contact",
            description: "This user cannot be added as a contact",
            variant: "destructive",
          });
          setIsLoading(false);
          return;
        }

        // Add contact (bidirectional - both users get each other as contacts)
        const { error: insertError } = await supabase
          .from('contacts')
          .insert({
            user_id: user.id,
            contact_user_id: profiles.user_id,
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
              user_id: profiles.user_id,
              contact_user_id: user.id,
            });
          
          toast({
            title: "Contact added",
            description: `${profiles.full_name || profiles.username || 'User'} has been added to your contacts`,
          });
          onContactAdded?.();
          setOpen(false);
          setSearchValue("");
        }
      } else {
        toast({
          title: "User not found",
          description: `No user found with that ${searchType}`,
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
          <Tabs value={searchType} onValueChange={(v) => setSearchType(v as "username" | "email")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="username" className="flex items-center gap-2">
                <AtSign className="w-4 h-4" />
                Username
              </TabsTrigger>
              <TabsTrigger value="email" className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Email
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="username" className="mt-4">
              <div className="relative">
                <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Enter username..."
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  className="pl-10"
                  onKeyDown={(e) => e.key === 'Enter' && handleAddContact()}
                />
              </div>
            </TabsContent>
            
            <TabsContent value="email" className="mt-4">
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Enter email address..."
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  className="pl-10"
                  type="email"
                  onKeyDown={(e) => e.key === 'Enter' && handleAddContact()}
                />
              </div>
            </TabsContent>
          </Tabs>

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
              disabled={!searchValue.trim() || isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 mr-2" />
                  Find & Add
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
