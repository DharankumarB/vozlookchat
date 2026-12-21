import { useState, useRef, useEffect } from "react";
import { 
  X, 
  User, 
  Shield, 
  Bell, 
  Palette, 
  Key, 
  Smartphone, 
  LogOut,
  ChevronRight,
  Camera,
  Lock,
  Eye,
  Clock,
  Fingerprint,
  Loader2,
  ArrowLeft
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface SettingsPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SettingsPanel = ({ open, onOpenChange }: SettingsPanelProps) => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const [readReceipts, setReadReceipts] = useState(true);
  const [onlineStatus, setOnlineStatus] = useState(true);
  const [lastSeen, setLastSeen] = useState(true);
  const [twoFactor, setTwoFactor] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [fullName, setFullName] = useState<string>("");
  const [username, setUsername] = useState<string>("");
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const handleLogout = async () => {
    await signOut();
    toast({
      title: "Logged out",
      description: "You have been securely logged out",
    });
    onOpenChange(false);
    navigate("/");
  };

  // Get user initials from name
  const getUserInitials = (name?: string) => {
    const displayName = name || fullName || user?.user_metadata?.full_name;
    if (displayName) {
      return displayName
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
    }
    return user?.email?.slice(0, 2).toUpperCase() || 'U';
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleEditAvatarClick = () => {
    editFileInputRef.current?.click();
  };

  const uploadAvatar = async (file: File): Promise<string | null> => {
    if (!user) return null;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid file type",
        description: "Please upload an image file",
        variant: "destructive",
      });
      return null;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please upload an image smaller than 5MB",
        variant: "destructive",
      });
      return null;
    }

    // Create file path with timestamp to bust cache
    const fileExt = file.name.split('.').pop();
    const filePath = `${user.id}/avatar-${Date.now()}.${fileExt}`;

    // Upload to storage
    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, { upsert: true });

    if (uploadError) throw uploadError;

    // Get signed URL (bucket is now private for security)
    // Use a long expiry (1 year) since avatar URLs are stored in profiles
    const { data: signedData, error: signedError } = await supabase.storage
      .from('avatars')
      .createSignedUrl(filePath, 60 * 60 * 24 * 365); // 1 year expiry

    if (signedError || !signedData?.signedUrl) {
      console.error('Error creating signed URL:', signedError);
      throw new Error('Failed to create avatar URL');
    }

    return signedData.signedUrl;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);

    try {
      const publicUrl = await uploadAvatar(file);
      if (!publicUrl) return;

      // Update profile with new avatar URL
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      setAvatarUrl(publicUrl);
      toast({
        title: "Avatar updated",
        description: "Your profile picture has been updated",
      });
    } catch (error: any) {
      console.error("Avatar upload error:", error);
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload avatar",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleEditFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);

    try {
      const publicUrl = await uploadAvatar(file);
      if (publicUrl) {
        setEditAvatarUrl(publicUrl);
      }
    } catch (error: any) {
      console.error("Avatar upload error:", error);
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload avatar",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleEditProfile = () => {
    setEditName(fullName || user?.user_metadata?.full_name || "");
    setEditUsername(username || "");
    setEditAvatarUrl(avatarUrl);
    setEditMode(true);
  };

  const handleSaveProfile = async () => {
    if (!user) return;

    setSaving(true);

    try {
      // Validate username format
      const trimmedUsername = editUsername.trim().toLowerCase();
      if (trimmedUsername && !/^[a-z0-9_]{3,20}$/.test(trimmedUsername)) {
        toast({
          title: "Invalid username",
          description: "Username must be 3-20 characters, using only letters, numbers, and underscores",
          variant: "destructive",
        });
        setSaving(false);
        return;
      }

      // Check if username is already taken (if changed)
      if (trimmedUsername && trimmedUsername !== username) {
        const { data: existingUser } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('username', trimmedUsername)
          .neq('user_id', user.id)
          .maybeSingle();

        if (existingUser) {
          toast({
            title: "Username taken",
            description: "This username is already in use. Please choose another.",
            variant: "destructive",
          });
          setSaving(false);
          return;
        }
      }

      // Update profile in database
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ 
          full_name: editName.trim(),
          username: trimmedUsername || null,
          avatar_url: editAvatarUrl 
        })
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      // Update local state
      setFullName(editName.trim());
      setUsername(trimmedUsername);
      setAvatarUrl(editAvatarUrl);
      setEditMode(false);

      toast({
        title: "Profile updated",
        description: "Your profile has been updated successfully",
      });
    } catch (error: any) {
      console.error("Profile update error:", error);
      toast({
        title: "Update failed",
        description: error.message || "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setEditMode(false);
    setEditName("");
    setEditUsername("");
    setEditAvatarUrl(null);
  };

  // Fetch current profile on open
  useEffect(() => {
    if (user && open) {
      supabase
        .from('profiles')
        .select('avatar_url, full_name, username, show_online_status, show_last_seen')
        .eq('user_id', user.id)
        .single()
        .then(({ data }) => {
          if (data?.avatar_url) {
            setAvatarUrl(data.avatar_url);
          }
          if (data?.full_name) {
            setFullName(data.full_name);
          }
          if (data?.username) {
            setUsername(data.username);
          }
          // Load privacy settings
          if (data?.show_online_status !== undefined) {
            setOnlineStatus(data.show_online_status);
          }
          if (data?.show_last_seen !== undefined) {
            setLastSeen(data.show_last_seen);
          }
        });
    }
  }, [user, open]);

  // Reset edit mode when dialog closes
  useEffect(() => {
    if (!open) {
      setEditMode(false);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-hidden p-0 bg-card border-border">
        <DialogHeader className="p-6 border-b border-border">
          {editMode ? (
            <div className="flex items-center gap-3">
              <button
                onClick={handleCancelEdit}
                className="p-1 rounded-full hover:bg-secondary/50 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <DialogTitle className="text-xl font-bold text-foreground">Edit Profile</DialogTitle>
            </div>
          ) : (
            <div>
              <DialogTitle className="text-xl font-bold text-foreground">Settings</DialogTitle>
              <p className="brand-signature mt-1 text-[9px]">A Product by VozLook Studios</p>
            </div>
          )}
        </DialogHeader>

        {/* Edit Profile Mode */}
        {editMode ? (
          <div className="p-6 space-y-6">
            {/* Avatar Edit */}
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                {editAvatarUrl ? (
                  <img
                    src={editAvatarUrl}
                    alt="Avatar"
                    className="w-24 h-24 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-3xl font-bold text-primary-foreground">
                    {getUserInitials(editName)}
                  </div>
                )}
                <button 
                  onClick={handleEditAvatarClick}
                  disabled={uploading}
                  className="absolute -bottom-1 -right-1 w-8 h-8 bg-primary rounded-full flex items-center justify-center border-2 border-card hover:bg-primary/80 transition-colors disabled:opacity-50"
                >
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-primary-foreground" />
                  ) : (
                    <Camera className="w-4 h-4 text-primary-foreground" />
                  )}
                </button>
                <input
                  ref={editFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleEditFileChange}
                  className="hidden"
                />
              </div>
              <p className="text-sm text-muted-foreground">Tap to change photo</p>
            </div>

            {/* Name Edit */}
            <div className="space-y-2">
              <Label htmlFor="displayName" className="text-sm font-medium">Display Name</Label>
              <Input
                id="displayName"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Enter your display name"
                className="bg-secondary/50"
              />
            </div>

            {/* Username Edit */}
            <div className="space-y-2">
              <Label htmlFor="username" className="text-sm font-medium">Username</Label>
              <Input
                id="username"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                placeholder="Choose a unique username"
                className="bg-secondary/50"
                maxLength={20}
              />
              <p className="text-xs text-muted-foreground">
                3-20 characters, letters, numbers, and underscores only. Others can find you by this username.
              </p>
            </div>

            {/* Email (read-only) */}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-muted-foreground">Email</Label>
              <p className="text-sm text-foreground py-2 px-3 bg-secondary/30 rounded-md">
                {user?.email}
              </p>
            </div>

            {/* Save Button */}
            <Button 
              onClick={handleSaveProfile}
              disabled={saving || !editName.trim()}
              className="w-full"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        ) : (
          <>
            {/* Content */}
            <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
              {/* Profile Section */}
              <div className="p-6 border-b border-border">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt="Avatar"
                        className="w-20 h-20 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-2xl font-bold text-primary-foreground">
                        {getUserInitials()}
                      </div>
                    )}
                    <button 
                      onClick={handleAvatarClick}
                      disabled={uploading}
                      className="absolute -bottom-1 -right-1 w-8 h-8 bg-secondary rounded-full flex items-center justify-center border-2 border-card hover:bg-secondary/80 transition-colors disabled:opacity-50"
                    >
                      {uploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">
                      {fullName || user?.user_metadata?.full_name || 'User'}
                    </h3>
                    {username && (
                      <p className="text-sm text-primary">@{username}</p>
                    )}
                    <p className="text-sm text-muted-foreground">{user?.email}</p>
                    <button 
                      onClick={handleEditProfile}
                      className="text-xs text-primary mt-1 hover:underline"
                    >
                      Edit Profile
                    </button>
                  </div>
                </div>
              </div>

          {/* Privacy Settings */}
          <div className="p-6 border-b border-border">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
              <Shield className="w-4 h-4" />
              Privacy
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Eye className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Read Receipts</p>
                    <p className="text-xs text-muted-foreground">Let others know when you've read messages</p>
                  </div>
                </div>
                <Switch checked={readReceipts} onCheckedChange={setReadReceipts} />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <User className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Online Status</p>
                    <p className="text-xs text-muted-foreground">Show when you're online</p>
                  </div>
                </div>
                <Switch 
                  checked={onlineStatus} 
                  onCheckedChange={async (checked) => {
                    setOnlineStatus(checked);
                    if (user) {
                      await supabase
                        .from('profiles')
                        .update({ show_online_status: checked })
                        .eq('user_id', user.id);
                    }
                  }} 
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Last Seen</p>
                    <p className="text-xs text-muted-foreground">Show your last activity time</p>
                  </div>
                </div>
                <Switch 
                  checked={lastSeen} 
                  onCheckedChange={async (checked) => {
                    setLastSeen(checked);
                    if (user) {
                      await supabase
                        .from('profiles')
                        .update({ show_last_seen: checked })
                        .eq('user_id', user.id);
                    }
                  }} 
                />
              </div>
            </div>
          </div>

          {/* Security Settings */}
          <div className="p-6 border-b border-border">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
              <Lock className="w-4 h-4" />
              Security
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Fingerprint className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Two-Factor Authentication</p>
                    <p className="text-xs text-muted-foreground">Add extra security to your account</p>
                  </div>
                </div>
                <Switch checked={twoFactor} onCheckedChange={setTwoFactor} />
              </div>
              <button className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                <div className="flex items-center gap-3">
                  <Key className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="text-sm font-medium text-foreground">Encryption Keys</p>
                    <p className="text-xs text-muted-foreground">Manage your encryption keys</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </button>
              <button className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                <div className="flex items-center gap-3">
                  <Smartphone className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="text-sm font-medium text-foreground">Active Sessions</p>
                    <p className="text-xs text-muted-foreground">View and manage your devices</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
          </div>

          {/* Other Settings */}
          <div className="p-6 border-b border-border">
            <div className="space-y-2">
              <button className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                <div className="flex items-center gap-3">
                  <Bell className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm font-medium text-foreground">Notifications</span>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </button>
              <button className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                <div className="flex items-center gap-3">
                  <Palette className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm font-medium text-foreground">Appearance</span>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
          </div>

          {/* Logout */}
          <div className="p-6">
            <Button 
              variant="destructive" 
              className="w-full"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SettingsPanel;
