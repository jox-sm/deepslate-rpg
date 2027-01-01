import type { AiExtraDesc } from "@/types/ai-server";

// A single chat/story line as rendered by the play screen.
export interface Message {
  role: "user" | "assistant";
  text: string;
  /** Optional structured payload: "matrix" renders as a table, not text. */
  extra?: AiExtraDesc;
}
