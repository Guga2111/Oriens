import { useCallback, useEffect, useRef, type CSSProperties } from "react";
import { X } from "lucide-react";
import { useSettings } from "@/context/SettingsContext";
import { Toaster as Sonner, toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/** A notice with Desfazer stays 10 seconds, paused while the pointer or the focus is on it. */
export const UNDO_TOAST_MS = 10_000;
const UNDO_HISTORY_MAX = 20;
const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

type UndoEntry = { message: string; undo: () => void };
const undoHistory: UndoEntry[] = [];

function runUndo(entry: UndoEntry) {
  const index = undoHistory.indexOf(entry);
  if (index >= 0) undoHistory.splice(index, 1);
  entry.undo();
}

/**
 * Shows `message` with Desfazer and keeps it in the ⌘Z / Ctrl+Z history of the last 20 actions, which still works
 * after the notice is gone.
 */
function undoToast(message: string, undo: () => void) {
  const entry = { message, undo };
  undoHistory.push(entry);
  if (undoHistory.length > UNDO_HISTORY_MAX) undoHistory.shift();
  toast.custom(id => <UndoToast id={id} message={message} onUndo={() => runUndo(entry)} />, { duration: Infinity });
}

/** Forgets every pending undo, as when the session changes: an undo belongs to the user who acted. */
function clearUndoHistory() {
  undoHistory.length = 0;
}

function editable(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

function UndoToast({ id, message, onUndo }: { id: string | number; message: string; onUndo: () => void }) {
  const remaining = useRef(UNDO_TOAST_MS);
  const startedAt = useRef(0);
  const timer = useRef<number>();
  const held = useRef({ pointer: false, focus: false });

  const run = useCallback(() => {
    startedAt.current = Date.now();
    timer.current = window.setTimeout(() => toast.dismiss(id), remaining.current);
  }, [id]);

  useEffect(() => {
    run();
    return () => window.clearTimeout(timer.current);
  }, [run]);

  function hold(reason: "pointer" | "focus", on: boolean) {
    const before = held.current.pointer || held.current.focus;
    held.current[reason] = on;
    const after = held.current.pointer || held.current.focus;
    if (!before && after) {
      window.clearTimeout(timer.current);
      remaining.current -= Date.now() - startedAt.current;
    } else if (before && !after) run();
  }

  return (
    <div role="status"
      className="flex w-full items-center gap-3 rounded-lg border bg-popover p-4 text-sm text-popover-foreground shadow-lg"
      onPointerEnter={() => hold("pointer", true)} onPointerLeave={() => hold("pointer", false)}
      onFocus={() => hold("focus", true)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) hold("focus", false); }}>
      <span className="flex-1">{message}</span>
      <Button type="button" variant="outline" size="sm" aria-keyshortcuts="Meta+Z Control+Z"
        onClick={() => { toast.dismiss(id); onUndo(); }}>
        Desfazer<Kbd className="ml-0.5 max-md:hidden">{MAC ? "⌘Z" : "Ctrl Z"}</Kbd>
      </Button>
      <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Fechar aviso" onClick={() => toast.dismiss(id)}>
        <X aria-hidden />
      </Button>
    </div>
  );
}

const Toaster = ({ style, ...props }: ToasterProps) => {
  const { preferences } = useSettings();
  const theme = preferences?.theme || "light";

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "z" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      // Inside a text field the field's own undo applies.
      if (editable(event.target) || undoHistory.length === 0) return;
      event.preventDefault();
      const entry = undoHistory[undoHistory.length - 1];
      runUndo(entry);
      toast(`Desfeito: ${entry.message}`);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      style={{ "--width": "26rem", ...style } as CSSProperties}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, clearUndoHistory, toast, undoToast };
