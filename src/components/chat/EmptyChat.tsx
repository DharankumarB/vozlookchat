import { Shield, Lock } from "lucide-react";
import Logo from "@/components/Logo";

const EmptyChat = () => {
  return (
    <div className="flex-1 flex items-center justify-center bg-background">
      <div className="text-center max-w-md px-6">
        {/* Icon */}
        <div className="relative w-24 h-24 mx-auto mb-8">
          <div className="absolute inset-0 bg-primary/20 rounded-3xl blur-xl" />
          <div className="relative w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 rounded-3xl flex items-center justify-center border border-border">
            <Logo size="lg" showText={false} />
          </div>
        </div>

        <h2 className="text-2xl font-bold text-foreground mb-3">
          Welcome to VozChat 👋
        </h2>
        <p className="text-muted-foreground mb-8">
          Select a chat from the sidebar to continue, or start a new secure conversation.
        </p>

        {/* Features */}
        <div className="flex items-center justify-center gap-6 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Shield className="w-4 h-4 text-primary" />
            <span>Encrypted</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Lock className="w-4 h-4 text-primary" />
            <span>Private</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmptyChat;
