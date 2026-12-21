import Logo from "@/components/Logo";
import vozlookLogo from "@/assets/vozlook-studios.png";

const Footer = () => {
  return (
    <footer id="about" className="border-t border-border/70 bg-black/10 px-6 py-14">
      <div className="mx-auto max-w-6xl">
        <div className="grid md:grid-cols-4 gap-8 mb-12">
          {/* Brand */}
          <div className="md:col-span-1">
            <Logo size="sm" />
            <p className="text-sm text-muted-foreground mt-4">
              Private conversations, thoughtfully made for the people who matter.
            </p>
            <p className="brand-signature mt-4 text-[10px]">A Product by VozLook Studios</p>
          </div>

          {/* Product */}
          <div>
            <h4 className="font-semibold text-foreground mb-4">Product</h4>
            <ul className="space-y-2">
              <li><a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Features</a></li>
              <li><a href="#security" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Security</a></li>
              <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Download</a></li>
              <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Pricing</a></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="font-semibold text-foreground mb-4">Company</h4>
            <ul className="space-y-2">
              <li><a href="#about" className="text-sm text-muted-foreground hover:text-foreground transition-colors">About</a></li>
              <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Blog</a></li>
              <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Careers</a></li>
              <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Contact</a></li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-semibold text-foreground mb-4">Legal</h4>
            <ul className="space-y-2">
              <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Privacy Policy</a></li>
              <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Terms of Service</a></li>
              <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Cookie Policy</a></li>
              <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">GDPR</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="flex flex-col items-center justify-between gap-6 border-t border-border pt-8 text-center md:flex-row md:text-left">
          <p className="text-sm text-muted-foreground">
            © 2026 VozLook Studios. All rights reserved.
          </p>
          <div className="flex items-center gap-6 md:gap-8">
            <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Terms
            </a>
            <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Contact
            </a>
          </div>
          <div className="flex items-center gap-3">
            <img src={vozlookLogo} alt="VozLook Studios" className="h-9 w-9 object-contain" />
            <div>
              <p className="text-xs font-medium text-foreground">Designed &amp; Developed by VozLook Studios</p>
              <p className="mt-1 text-[10px] tracking-[0.12em] text-muted-foreground">Imagine. Design. Build. Impact.</p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
