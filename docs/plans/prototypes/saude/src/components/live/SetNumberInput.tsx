import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { shake } from "@/lib/motion";

const toText = (n: number) => String(n).replace(".", ",");
const toNumber = (text: string) => (text.trim() === "" ? NaN : Number(text.replace(",", ".")));

/**
 * Campo numérico que só grava valores válidos, com vírgula decimal. Apagar o conteúdo não zera a série:
 * o último valor fica visível como placeholder e volta ao sair do campo. Um valor fora do
 * intervalo restaura o que havia antes da edição e avisa por `onReject`.
 */
export function SetNumberInput({
  value,
  min,
  max,
  integer = false,
  onCommit,
  onReject,
  onFocus,
  ...props
}: {
  value: number;
  min: number;
  max: number;
  integer?: boolean;
  onCommit: (v: number) => void;
  onReject: (kept: number) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max">) {
  const [draft, setDraft] = useState<string | null>(null);
  const valueOnFocusRef = useRef(value);
  const isValid = (n: number) => Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n));

  return (
    <Input
      {...props}
      type="text"
      autoComplete="off"
      inputMode={integer ? "numeric" : "decimal"}
      placeholder={toText(value)}
      value={draft ?? toText(value)}
      aria-invalid={draft !== null && !isValid(toNumber(draft))}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        const n = toNumber(text);
        if (isValid(n)) return onCommit(n);
        // Sem isto, digitar "1000" deixaria gravado o "100" intermediário
        onCommit(valueOnFocusRef.current);
        if (text.trim() === "") return;
        onReject(valueOnFocusRef.current);
        shake(e.currentTarget);
      }}
      onFocus={(e) => {
        valueOnFocusRef.current = value;
        onFocus?.(e);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
