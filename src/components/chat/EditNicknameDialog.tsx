import { useState } from "react";
import { Edit2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface EditNicknameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contactId: string;
  currentNickname: string | null;
  originalName: string;
  onNicknameUpdated: () => void;
}

const EditNicknameDialog = ({
  open,
  onOpenChange,
  contactId,
  currentNickname,
  originalName,
  onNicknameUpdated,
}: EditNicknameDialogProps) => {
  const [nickname, setNickname] = useState(currentNickname || "");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSave = async () => {
    setIsLoading(true);

    try {
      const { error } = await supabase
        .from("contacts")
        .update({ nickname: nickname.trim() || null })
        .eq("id", contactId);

      if (error) throw error;

      toast({
        title: "Nickname updated",
        description: nickname.trim()
          ? `Contact will now appear as "${nickname.trim()}"`
          : "Nickname has been cleared",
      });

      onNicknameUpdated();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update nickname",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setNickname("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <Edit2 className="w-5 h-5 text-primary" />
            Edit Nickname
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div>
            <p className="text-sm text-muted-foreground mb-2">
              Original name: <span className="text-foreground">{originalName}</span>
            </p>
            <div className="relative">
              <Input
                placeholder="Enter a nickname..."
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="pr-10 bg-secondary/50 border-border"
              />
              {nickname && (
                <button
                  onClick={handleClear}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Leave empty to use the original name
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              onClick={handleSave}
              disabled={isLoading}
            >
              {isLoading ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EditNicknameDialog;
