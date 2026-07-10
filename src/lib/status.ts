import type { ClientStatus } from "@prisma/client";

export const statusLabels: Record<ClientStatus, string> = {
  NEW: "Новый",
  IN_PROGRESS: "В работе",
  CLOSED: "Закрыт"
};

export const statusOptions = [
  { value: "NEW", label: "Новый" },
  { value: "IN_PROGRESS", label: "В работе" },
  { value: "CLOSED", label: "Закрыт" }
] as const;

export function isClientStatus(value: FormDataEntryValue | null): value is ClientStatus {
  return value === "NEW" || value === "IN_PROGRESS" || value === "CLOSED";
}
