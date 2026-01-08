import { useState } from "react";
import { Timer, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

export type DestructTime = null | 5 | 10 | 30 | 60;

interface SelfDestructTimerProps {
  value: DestructTime;
  onChange: (value: DestructTime) => void;
}

const timerOptions: { value: DestructTime; label: string }[] = [
  { value: null, label: "Off" },
  { value: 5, label: "5 seconds" },
  { value: 10, label: "10 seconds" },
  { value: 30, label: "30 seconds" },
  { value: 60, label: "1 minute" },
];

const SelfDestructTimer = ({ value, onChange }: SelfDestructTimerProps) => {
  const [open, setOpen] = useState(false);

  const selectedOption = timerOptions.find((opt) => opt.value === value);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant={value ? "secondary" : "ghost"}
          size="sm"
          className={`gap-1 h-8 px-2 ${value ? "text-destructive" : ""}`}
        >
          <Timer className="w-4 h-4" />
          {value && (
            <>
              <span className="text-xs">{value}s</span>
              <ChevronDown className="w-3 h-3" />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[140px]">
        {timerOptions.map((option) => (
          <DropdownMenuItem
            key={option.value ?? "off"}
            onClick={() => {
              onChange(option.value);
              setOpen(false);
            }}
            className={value === option.value ? "bg-accent" : ""}
          >
            <Timer className="w-4 h-4 mr-2" />
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default SelfDestructTimer;
