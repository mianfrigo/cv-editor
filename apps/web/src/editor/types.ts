import type { CvDoc, Section } from "@cv/schema";

export type State = { title: string; doc: CvDoc };
export type Of<T extends Section["type"]> = Extract<Section, { type: T }>;
export type EditSection = <T extends Section["type"]>(
  key: string,
  type: T,
  fn: (s: Of<T>) => void,
) => void;
