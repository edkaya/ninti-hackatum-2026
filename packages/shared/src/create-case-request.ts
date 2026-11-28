import type { AvatarName } from "./avatar-name.js";
import type { CreateCaseSymptom } from "./create-case-symptom.js";

export interface CreateCaseRequest {
  name: string;
  age: number;
  sex: "female" | "male";
  reasonForVisit: string;
  diagnosis: string;
  avatar: AvatarName;
  symptoms: CreateCaseSymptom[];
}
