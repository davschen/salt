// What a function asks an AI model, whoever makes it (ai.ts sends it).

/** Something to show the model: words, or a JPEG as base64. */
export type Part = string | { jpeg: string };

export type Question = {
  /** What it's for and how to answer. Never holds anything a person wrote. */
  system: string;
  parts: Part[];
  maxTokens: number;
  /** Milliseconds, for the whole answer. */
  timeout: number;
  /** The answer is one JSON object. */
  json?: boolean;
  /** Let it think first: better, and slower to start. */
  think?: boolean;
};
