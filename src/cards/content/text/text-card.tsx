import { type ChangeEvent, useCallback } from "react";

import type { TextCardContent } from "@/cards/types";

interface TextCardProps {
  content: TextCardContent;
  onTextChange?: (text: string) => void;
}

export function TextCard({ content, onTextChange }: TextCardProps) {
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      onTextChange?.(event.target.value);
    },
    [onTextChange]
  );

  return (
    <textarea
      aria-label="Canvas note text"
      className="block h-full min-h-28 w-full resize-none bg-transparent p-0 text-neutral-800 leading-relaxed outline-none placeholder:text-neutral-400"
      data-no-drag
      onChange={handleChange}
      placeholder="Write a note..."
      spellCheck
      style={{ fontSize: content?.fontSize ?? 16 }}
      value={content?.text ?? ""}
    />
  );
}
