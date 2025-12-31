import { Shield } from "lucide-react";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

const Logo = ({ size = "md", showText = true }: LogoProps) => {
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-10 h-10",
    lg: "w-14 h-14",
  };

  const textSizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-3xl",
  };

  return (
    <div className="flex items-center gap-3">
      <div className={`${sizeClasses[size]} relative`}>
        <div className="absolute inset-0 bg-primary/30 rounded-xl blur-lg animate-pulse-glow" />
        <div className="relative w-full h-full bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center shadow-lg">
          <Shield className="w-1/2 h-1/2 text-primary-foreground" strokeWidth={2.5} />
        </div>
      </div>
      {showText && (
        <div className="flex flex-col">
          <span className={`${textSizes[size]} font-bold tracking-tight text-gradient`}>
            VOZLOOK
          </span>
          {size === "lg" && (
            <span className="text-xs text-muted-foreground tracking-widest uppercase">
              Secure Chat
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default Logo;
