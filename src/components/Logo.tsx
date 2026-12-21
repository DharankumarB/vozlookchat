import vozlookLogo from "@/assets/vozlook-logo.png";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

const Logo = ({ size = "md", showText = true }: LogoProps) => {
  const sizeClasses = {
    sm: "w-10 h-10",
    md: "w-12 h-12",
    lg: "w-16 h-16",
  };

  const textSizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-3xl",
  };

  return (
    <div className="flex items-center gap-3">
      <div className={`${sizeClasses[size]} relative`}>
        <img 
          src={vozlookLogo} 
          alt="VozChat logo" 
          className="w-full h-full object-contain"
        />
      </div>
      {showText && (
        <div className="flex flex-col">
          <span className={`${textSizes[size]} font-bold tracking-tight text-gradient`}>
            VozChat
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
