import { ArrowRight, Lock, MessageCircle, Shield, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import Logo from "@/components/Logo";
import { useNavigate } from "react-router-dom";
import vozchatLogo from "@/assets/vozchat-orbit.png";

const Hero = () => {
  const navigate = useNavigate();

  return (
    <section className="relative flex min-h-[min(900px,100svh)] flex-col overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,hsl(var(--background))_100%)]" />
      </div>

      {/* Navigation */}
      <nav className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Logo size="md" />
        <div className="hidden items-center gap-8 md:flex">
          <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Features</a>
          <a href="#security" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Security</a>
          <a href="#about" className="text-sm text-muted-foreground hover:text-foreground transition-colors">About</a>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/login")}>
            Log In
          </Button>
          <Button variant="hero" size="sm" onClick={() => navigate("/signup")}>
            Get Started
          </Button>
        </div>
      </nav>

      {/* Hero Content */}
      <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-6 pb-20 pt-10 md:grid-cols-[1.05fr_0.95fr] md:px-10 lg:gap-16 lg:px-12 lg:pb-24">
        <div className="max-w-2xl text-center md:text-left">
          {/* Badge */}
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-card/60 px-4 py-2 backdrop-blur-xl">
            <Lock className="h-4 w-4 text-accent" />
            <span className="text-sm text-muted-foreground">End-to-end encrypted</span>
            <span className="mx-1 h-1 w-1 rounded-full bg-border" />
            <span className="text-xs text-muted-foreground">Made for privacy</span>
          </div>

          {/* Headline */}
          <h1 className="mb-6 text-4xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-5xl md:text-6xl lg:text-[4.4rem]">
            Private conversations.
            <br />
            <span className="text-gradient">Zero compromise.</span>
          </h1>

          {/* Subtext */}
          <p className="mx-auto mb-9 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg md:mx-0">
            Thoughtful, secure messaging for the conversations that matter. Stay close, share freely, and keep your privacy yours.
          </p>

          {/* CTAs */}
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row md:justify-start">
            <Button variant="hero" size="xl" onClick={() => navigate("/chat")}>
              Start a conversation
              <ArrowRight className="w-5 h-5" />
            </Button>
            <Button variant="glass" size="xl" onClick={() => navigate("/signup")}>
              Create Account
            </Button>
          </div>

          {/* Trust indicators */}
          <div className="mt-12 flex items-center justify-center gap-5 sm:gap-8 md:justify-start">
            <div className="text-center">
              <p className="text-xl font-semibold text-foreground">Private</p>
              <p className="mt-1 text-xs text-muted-foreground">By design</p>
            </div>
            <div className="w-px h-12 bg-border" />
            <div className="text-center">
              <p className="text-xl font-semibold text-foreground">Secure</p>
              <p className="mt-1 text-xs text-muted-foreground">Every message</p>
            </div>
            <div className="w-px h-12 bg-border" />
            <div className="text-center">
              <p className="text-xl font-semibold text-foreground">VozChat</p>
              <p className="mt-1 text-xs text-muted-foreground">By VozLook Studios</p>
            </div>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[500px] md:ml-auto">
          <div className="absolute -inset-8 rounded-[2rem] bg-primary/10 blur-3xl" />
          <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#120c1e]/90 p-5 shadow-[0_32px_100px_-40px_rgba(135,60,235,0.65)] backdrop-blur-2xl sm:p-7">
            <div className="absolute -right-20 -top-24 h-56 w-56 rounded-full bg-primary/15 blur-3xl" />
            <div className="relative flex items-center justify-between border-b border-white/10 pb-5">
              <div className="flex items-center gap-3">
                <img src={vozchatLogo} alt="" className="h-12 w-12 object-contain" />
                <div>
                  <p className="font-semibold text-foreground">Your conversations</p>
                  <p className="text-xs text-muted-foreground">A little more personal.</p>
                </div>
              </div>
              <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] text-emerald-200">Private</span>
            </div>

            <div className="relative space-y-4 py-7">
              <div className="flex items-end gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium text-secondary-foreground">A</div>
                <div className="max-w-[82%] rounded-2xl rounded-bl-md border border-white/5 bg-white/[0.06] px-4 py-3">
                  <p className="text-sm leading-6 text-foreground">Made it home. Thanks for a lovely evening ✨</p>
                  <p className="mt-1.5 text-[10px] text-muted-foreground">8:42 PM</p>
                </div>
              </div>
              <div className="flex justify-end">
                <div className="max-w-[82%] rounded-2xl rounded-br-md bg-gradient-to-br from-primary to-[#7130c9] px-4 py-3 shadow-lg shadow-primary/15">
                  <p className="text-sm leading-6 text-white">Always. Let’s do it again soon 💜</p>
                  <p className="mt-1.5 text-right text-[10px] text-white/70">8:43 PM</p>
                </div>
              </div>
              <div className="flex items-center justify-center gap-2 rounded-full border border-accent/15 bg-accent/[0.06] px-4 py-2.5 text-xs text-muted-foreground">
                <Shield className="h-3.5 w-3.5 text-accent" />
                A quiet layer of privacy, built in
              </div>
            </div>

            <div className="relative flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4 py-3">
              <MessageCircle className="h-4 w-4 text-accent" />
              <span className="flex-1 text-sm text-muted-foreground">Write a message…</span>
              <Sparkles className="h-4 w-4 text-primary" />
            </div>
          </div>
          <p className="relative mt-5 text-center text-xs text-muted-foreground">
            <span className="brand-signature text-[10px]">A Product by VozLook Studios</span>
          </p>
        </div>
      </div>
    </section>
  );
};

export default Hero;
