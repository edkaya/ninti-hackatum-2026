import type { AvatarName } from "./avatar-name.js";
import type { CreateCaseSymptom } from "./create-case-symptom.js";
import type { PersonalityId } from "./personality.js";

export interface CreateCaseRequest {
  name: string;
  age: number;
  sex: "female" | "male";
  reasonForVisit: string;
  diagnosis: string;
  avatar: AvatarName;
  /** Default behaviour on the door note; the student can change it. Defaults to neutral. */
  personalityId?: PersonalityId;
  symptoms: CreateCaseSymptom[];
}
