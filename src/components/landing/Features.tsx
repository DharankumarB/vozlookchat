import { Shield, EyeOff, FileKey, Timer, Lock, Fingerprint } from "lucide-react";
import FeatureCard from "@/components/FeatureCard";

const features = [
  {
    icon: Shield,
    title: "End-to-End Encryption",
    description: "Messages are encrypted on your device and only decrypted by the recipient. Not even we can read them.",
  },
  {
    icon: EyeOff,
    title: "No Ads, No Tracking",
    description: "Your data is yours. We don't track, analyze, or sell your conversations. Ever.",
  },
  {
    icon: FileKey,
    title: "Secure File Sharing",
    description: "Share documents, images, and files with the same level of encryption as your messages.",
  },
  {
    icon: Timer,
    title: "Self-Destruct Messages",
    description: "Set timers on sensitive messages. Once expired, they vanish from all devices permanently.",
  },
  {
    icon: Lock,
    title: "Screen Security",
    description: "Get notified if someone screenshots your conversation. Privacy alerts keep you informed.",
  },
  {
    icon: Fingerprint,
    title: "Biometric Lock",
    description: "Add an extra layer of security with fingerprint or face recognition to access your chats.",
  },
];

const Features = () => {
  return (
    <section id="features" className="relative py-24 px-6">
      <div className="max-w-6xl mx-auto">
        {/* Section Header */}
        <div id="security" className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Security Without <span className="text-gradient">Sacrifice</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Every feature is designed with privacy at its core. 
            Communicate freely, knowing your conversations are protected.
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <FeatureCard
              key={feature.title}
              icon={feature.icon}
              title={feature.title}
              description={feature.description}
              delay={index * 100}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default Features;
