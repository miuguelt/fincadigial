import { Stethoscope, Syringe } from "lucide-react";
import { getStatusBadgeClass } from "@/shared/utils/badgeStyles";

export function HistoryTypeBadge({ type }: { type: string }) {
  const isVaccination = (type || "").toLowerCase().includes("vacun");
  const classes = isVaccination
    ? getStatusBadgeClass("info")
    : getStatusBadgeClass("success");
  const Icon = isVaccination ? Syringe : Stethoscope;
  const label = type || (isVaccination ? "Vacunación" : "Tratamiento");

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${classes}`}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

type InfoBadgeVariant = "default" | "secondary" | "destructive" | "success";

interface InfoFieldProps {
  label: string;
  value: unknown;
  fullWidth?: boolean;
  badge?: boolean;
  badgeVariant?: InfoBadgeVariant;
}

const BADGE_VARIANT_MAP: Record<InfoBadgeVariant, "info" | "neutral" | "danger" | "success"> = {
  default: "info",
  secondary: "neutral",
  destructive: "danger",
  success: "success",
};

export function InfoField({
  label,
  value,
  fullWidth = false,
  badge = false,
  badgeVariant = "default",
}: InfoFieldProps) {
  const displayValue =
    value !== null && value !== undefined && value !== ""
      ? String(value)
      : "—";

  return (
    <div className={`space-y-1.5 ${fullWidth ? "col-span-full" : ""}`}>
      <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      {badge ? (
        <span
          className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${getStatusBadgeClass(BADGE_VARIANT_MAP[badgeVariant])}`}
        >
          {displayValue}
        </span>
      ) : (
        <div
          className={`text-sm font-medium text-foreground ${fullWidth ? "whitespace-pre-wrap" : ""}`}
        >
          {displayValue}
        </div>
      )}
    </div>
  );
}
