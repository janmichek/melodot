import {Checkbox} from "@/shared/ui/checkbox"
import type {CheckButtonProps} from "@types"

export function CheckButton({
  id,
  checked,
  onChange,
  disabled = false,
  children,
}: CheckButtonProps) {
  return (
    <label
      htmlFor={id}
      className={`relative inline-flex items-center ${
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
      }`}>
      <Checkbox
        id={id}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="sr-only peer"/>
      <span
        className={`
          inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm font-medium transition-colors
          ${checked
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-background hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50"
          }
        `}>
        {children}
      </span>
    </label>
  )
}
