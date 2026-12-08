export type LearnerGrade = 5 | 6;
export type ItemGrade = 4 | 5 | 6;
export type ItemDifficultyTier = "beginning" | "developing" | "proficient";
export type ResponseTier = "beginning-response" | "developing-response" | "proficient-response";

export const assessmentTopics = [
  "Whole Numbers and Operations",
  "Fractions",
  "Decimals",
  "Measurement",
  "Geometry",
  "Patterns and Problem-Solving",
] as const;
export type AssessmentTopic = (typeof assessmentTopics)[number];

export const assessmentPlacements = ["Beginning", "Developing", "Proficient"] as const;
export type AssessmentPlacement = (typeof assessmentPlacements)[number];

export const itemDifficultyLabels: Record<ItemDifficultyTier, string> = {
  beginning: "Beginning",
  developing: "Developing",
  proficient: "Proficient",
};

export const responseTierLabels: Record<ResponseTier, string> = {
  "beginning-response": "Beginning",
  "developing-response": "Developing",
  "proficient-response": "Proficient",
};
