import vozchatLogo from "@/assets/vozchat-orbit.png";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  surface?: "dark" | "light";
}

const Logo = ({ size = "md", showText = true, surface = "dark" }: LogoProps) => {
  const sizeClasses = {
    sm: "w-11 h-11",
    md: "w-14 h-14",
    lg: "w-[4.5rem] h-[4.5rem]",
  };

  const textSizes = {
    sm: "text-base",
    md: "text-xl",
    lg: "text-3xl",
  };
  const wordmarkColor = surface === "light" ? "text-[#21103B]" : "text-foreground";
  const chatColor = surface === "light" ? "text-[#873CEB]" : "text-gradient";

  return (
    <div className="flex items-center gap-3">
      <div className={`${sizeClasses[size]} relative shrink-0`}>
        <img
          src={vozchatLogo}
          alt="VozChat logo" 
          className="w-full h-full object-contain"
        />
      </div>
      {showText && (
        <div className="flex min-w-0 flex-col leading-tight">
          <span className={`${textSizes[size]} font-bold tracking-tight`}>
            <span className={wordmarkColor}>Voz</span><span className={chatColor}>Chat</span>
          </span>
          {size !== "sm" && (
            <span className={`mt-1 text-[9px] font-medium text-muted-foreground ${size === "lg" ? "tracking-[0.16em]" : "tracking-[0.1em]"} uppercase`}>
              A Product by VozLook Studios
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default Logo;
