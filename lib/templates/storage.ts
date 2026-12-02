import type { FormattingTemplate } from "@/types";
import { assertTemplate, demoTemplate } from "./default-template";

const STORAGE_KEY = "checker.formatting-templates.v1";

export function loadTemplates(): FormattingTemplate[] {
  if (typeof window === "undefined") return [demoTemplate];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [demoTemplate];
    const valid = parsed.filter((item): item is FormattingTemplate => {
      try {
        assertTemplate(item);
        return true;
      } catch {
        return false;
      }
    });
    return [demoTemplate, ...valid.filter((item) => item.id !== demoTemplate.id)];
  } catch {
    return [demoTemplate];
  }
}

export function saveTemplate(template: FormattingTemplate): void {
  assertTemplate(template);
  const custom = loadTemplates().filter(
    (item) => !item.isDemo && item.id !== template.id,
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...custom, template]));
}

export function deleteTemplate(id: string): void {
  const custom = loadTemplates().filter((item) => !item.isDemo && item.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
}

export function importTemplate(raw: string): FormattingTemplate {
  const parsed: unknown = JSON.parse(raw);
  assertTemplate(parsed);
  return { ...parsed, isDemo: false };
}
