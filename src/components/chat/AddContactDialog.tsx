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

interface ContactOperationError {
  code: string;
  details: string;
  hint: string;
  message: string;
  name: string;
  status?: number;
}

const getContactOperationError = (error: unknown): ContactOperationError => {
  if (!error || typeof error !== "object") {
    return { code: "", details: "", hint: "", message: String(error), name: "" };
  }

  const details = error as Record<string, unknown>;
  return {
    code: typeof details.code === "string" ? details.code : "",
    details: typeof details.details === "string" ? details.details : "",
    hint: typeof details.hint === "string" ? details.hint : "",
    message: typeof details.message === "string" ? details.message : "",
    name: typeof details.name === "string" ? details.name : "",
    status: typeof details.status === "number" ? details.status : undefined,
  };
};

const getContactSearchFeedback = (error: unknown) => {
  const details = getContactOperationError(error);
  const message = details.message.toLowerCase();

  if (
    details.status === 401 ||
    details.code === "PGRST301" ||
    details.code === "refresh_token_not_found" ||
    details.name === "AuthSessionMissingError" ||
    /jwt.*(expired|invalid)|session.*(missing|expired)|not authenticated/.test(message)
  ) {
    return {
      title: "Sign in required",
      description: "Your session has expired. Sign in again to search for contacts.",
    };
  }

  if (
    details.name === "AuthRetryableFetchError" ||
    details.status === 0 ||
    /failed to fetch|network error|network request failed|load failed/.test(message)
  ) {
    return {
      title: "Connection problem",
      description: "Check your internet connection and try searching again.",
    };
  }

  if (/rate limit/.test(message)) {
    return {
      title: "Search limit reached",
      description: "Please wait a while before searching again.",
    };
  }

  return {
    title: "Search unavailable",
    description: "Contact search is temporarily unavailable. Please try again later.",
  };
};

const logContactOperationError = (context: string, error: unknown) => {
  if (import.meta.env.DEV) {
    console.error(context, getContactOperationError(error));
  }
};

const AddContactDialog = ({ onContactAdded }: AddContactDialogProps) => {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [foundUser, setFoundUser] = useState<FoundUser | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const { user, session } = useAuth();
  const { toast } = useToast();

  const handleSearch = async () => {
    const searchTermRaw = email.trim();
    if (!searchTermRaw) {
      toast({
        title: "Enter an email or username",
        description: "Add an email address or username to search.",
        variant: "destructive",
      });
      return;
    }

    if (!user || !session) {
      toast({
        title: "Sign in required",
        description: "Sign in again before searching for contacts.",
        variant: "destructive",
      });
      return;
    }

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

    const currentEmail = (user.email || "").trim().toLowerCase();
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
      const { data: myProfile, error: profileError } = await supabase
        .from("profiles")
        .select("username")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      const myUsername = (myProfile?.username || "").trim().toLowerCase();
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
        { search_email: searchTerm }
      );

      if (searchError) throw searchError;

      if (!searchResults || searchResults.length === 0) {
        toast({
          title: "No account found",
          description: "No VozChat account matches that email or username.",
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
      const { data: existingContact, error: contactLookupError } = await supabase
        .from("contacts")
        .select("id")
        .eq("user_id", user.id)
        .eq("contact_user_id", contactProfile.user_id)
        .maybeSingle();

      if (contactLookupError) throw contactLookupError;

      if (existingContact) {
        toast({
          title: "Already in contacts",
          description: "This person is already in your contacts.",
          variant: "destructive",
        });
        return;
      }

      setFoundUser(contactProfile);
    } catch (error) {
      logContactOperationError("Contact search failed", error);
      const feedback = getContactSearchFeedback(error);
      toast({
        title: feedback.title,
        description: feedback.description,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddContact = async () => {
    if (!foundUser) return;

    if (!user || !session) {
      toast({
        title: "Sign in required",
        description: "Your session has expired. Sign in again to add this contact.",
        variant: "destructive",
      });
      return;
    }

    setIsAdding(true);

    try {
      const { error: insertError } = await supabase.from("contacts").insert({
        user_id: user.id,
        contact_user_id: foundUser.user_id,
      });

      if (insertError) {
        if (insertError.code === "23505") {
          toast({
            title: "Already in contacts",
            description: "This person is already in your contacts.",
            variant: "destructive",
          });
          return;
        }

        logContactOperationError("Adding contact failed", insertError);
        const feedback = getContactSearchFeedback(insertError);
        toast({
          title: feedback.title === "Search unavailable" ? "Failed to add contact" : feedback.title,
          description: feedback.description,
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
      logContactOperationError("Adding contact failed", error);
      const feedback = getContactSearchFeedback(error);
      toast({
        title: feedback.title === "Search unavailable" ? "Failed to add contact" : feedback.title,
        description: feedback.description,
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
