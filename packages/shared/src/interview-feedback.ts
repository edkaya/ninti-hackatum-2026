import type { FactCategory } from "./case-sheet.js";

export interface InterviewFeedback {
  coverage: {
    revealed: number;
    fullyRevealed: number;
    total: number;
    weightedPercent: number | null;
  };
  facts: {
    id: string;
    category: FactCategory;
    text: string;
    status: "revealed" | "partial" | "hidden";
    released: string[];
    remaining: string[];
    askedButWithheld: boolean;
    critical: boolean;
    suggestedQuestion?: string;
  }[];
  precision: "precise" | "mixed" | "unfocused" | "insufficient" | "unavailable";
  diagnosis: {
    expected: string | null;
    outcome:
      "identified" | "considered" | "incorrect" | "not-stated" | "unavailable";
  };
  transcript: { speaker: "student" | "patient"; text: string }[];
  /** A short written review: how it went, one strength, one thing to change. Null when the model was unavailable. */
  summary?: { overview: string; strength: string; focus: string } | null;
}
