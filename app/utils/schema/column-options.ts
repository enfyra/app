type ColumnOptionsState = {
  type?: string;
  options?: unknown;
};

export function parseColumnOptions(options: unknown): string[] {
  if (Array.isArray(options)) return options.map(String);
  if (typeof options !== "string") return [];
  const trimmed = options.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {}
  const braceMatch = trimmed.match(/^\{(.*)\}$/);
  if (!braceMatch) return [];
  return (braceMatch[1] ?? "")
    .split(",")
    .map((option) => option.trim().replace(/^"|"$/g, ""));
}

export function normalizeColumnOptions<T extends ColumnOptionsState>(column: T): T {
  if (column.type === "decimal") {
    if (column.options && typeof column.options === "object" && !Array.isArray(column.options)) {
      const raw = column.options as Record<string, unknown>;
      const next: Record<string, number> = {};
      if (raw.precision !== undefined && raw.precision !== null && raw.precision !== "") {
        const p = Number(raw.precision);
        if (Number.isInteger(p) && p > 0) next.precision = p;
      }
      if (raw.scale !== undefined && raw.scale !== null && raw.scale !== "") {
        const s = Number(raw.scale);
        if (Number.isInteger(s) && s >= 0) next.scale = s;
      }
      if (Object.keys(next).length > 0) {
        column.options = next;
      } else {
        delete column.options;
      }
    } else {
      delete column.options;
    }
    return column;
  }
  if (column.type !== "enum" && column.type !== "array-select") {
    delete column.options;
    return column;
  }
  column.options = [
    ...new Set(
      parseColumnOptions(column.options)
        .map((option) => option.trim())
        .filter(Boolean),
    ),
  ];
  return column;
}

export function validateColumnOptions(
  type: unknown,
  options: unknown,
): string | null {
  if (type !== "enum" && type !== "array-select") return null;
  return parseColumnOptions(options).some((option) => option.trim())
    ? null
    : "At least one option is required";
}
