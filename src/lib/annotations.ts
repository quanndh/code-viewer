import type { LineRange } from './ranges';

export type AnnotationKind = 'comment' | 'finding';

export type CodeAnnotation = Readonly<{
  id: string;
  kind: AnnotationKind;
  range: LineRange;
  createdAt: number;
  title?: string;
  body: string;
}>;

export function createId(prefix: string): string {
  // good enough for in-memory demo state
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

