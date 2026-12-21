import { useRef, type ComponentProps } from "react";
import { Bold } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Props = Omit<ComponentProps<typeof Textarea>, "onChange" | "value"> & {
  value: string;
  onChange: (value: string) => void;
};

export default function RichTextArea({ className, onChange, value, ...props }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const makeBold = () => {
    const textarea = ref.current;
    if (!textarea) return;
    const { selectionStart, selectionEnd } = textarea;
    const selected = value.slice(selectionStart, selectionEnd);
    const text = selected || "bold text";
    const next = `${value.slice(0, selectionStart)}**${text}**${value.slice(selectionEnd)}`;
    onChange(next);
    requestAnimationFrame(() => {
      textarea.focus();
      const start = selectionStart + 2;
      textarea.setSelectionRange(start, start + text.length);
    });
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" variant="outline" onMouseDown={(e) => e.preventDefault()} onClick={makeBold} aria-label="Bold selected text" title="Bold selected text">
          <Bold className="h-3.5 w-3.5" /> Bold
        </Button>
        <span className="text-xs text-stone">Select words and click Bold. Press Enter twice to start a new paragraph.</span>
      </div>
      <Textarea ref={ref} className={className} value={value} onChange={(e) => onChange(e.target.value)} {...props} />
    </div>
  );
}
