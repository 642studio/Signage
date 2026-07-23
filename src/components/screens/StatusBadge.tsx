import type { ScreenStatus } from "@/lib/types";

const styles: Record<ScreenStatus, string> = {
  online: "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400",
  offline: "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400",
  error: "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400",
  unregistered: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
};

const labels: Record<ScreenStatus, string> = {
  online: "Online",
  offline: "Offline",
  error: "Error",
  unregistered: "Sin registrar",
};

export default function StatusBadge({ status }: { status: ScreenStatus }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}
