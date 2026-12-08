import "server-only";

import { uncheckedItem, type ItemBankDetail, type ItemBankReview, type ItemChecks } from "./item-bank-contract";

const allPassed: ItemChecks = { answerKey: "Pass", wording: "Pass", grade: "Pass", curriculum: "Pass", tier: "Pass" };
const pending: ItemBankReview = { status: "Pending review", checks: uncheckedItem, note: "", revision: 0, savedAt: null };

export const syntheticBank: readonly ItemBankDetail[] = [
  {
    id: "add-unlike-fractions", topic: "Fractions", itemGrade: 5, difficulty: "beginning",
    prompt: "What is 1/2 + 1/4?",
    competency: "Add fractions with unlike denominators.",
    answerKey: "3/4", expectedReasoning: "Rename one half as two quarters, then add one more quarter.",
    acceptedAnswerFormat: { format: "number", comparison: "exact", guidance: "Fraction, equivalent fraction, or decimal." },
    review: pending,
  },
  {
    id: "mixed-fraction-sum", topic: "Fractions", itemGrade: 5, difficulty: "developing",
    prompt: "What is 1 1/2 + 2 1/4?",
    competency: "Add mixed numbers with unlike denominators.",
    answerKey: "3 3/4", expectedReasoning: "Add the whole numbers. Rename one half as two quarters and combine the fractions.",
    acceptedAnswerFormat: { format: "number", comparison: "exact", guidance: "Mixed number, improper fraction, or decimal." },
    review: { ...pending, checks: allPassed, revision: 1, savedAt: "2026-04-20T09:00:00Z" },
  },
  {
    id: "compare-decimals", topic: "Decimals", itemGrade: 6, difficulty: "developing",
    prompt: "Which is greater, 0.35 or 0.5?",
    competency: "Compare decimals using place value.",
    answerKey: "0.5", expectedReasoning: "Write 0.5 as 0.50. Fifty hundredths is greater than thirty-five hundredths.",
    acceptedAnswerFormat: { format: "number", comparison: "exact", guidance: "Decimal equivalent to 0.5." },
    review: { ...pending, checks: allPassed, revision: 1, savedAt: "2026-04-20T09:15:00Z" },
  },
  {
    id: "hundredths-product", topic: "Decimals", itemGrade: 6, difficulty: "proficient",
    prompt: "What is 1.2 × 0.3?",
    competency: "Multiply decimals using place-value reasoning.",
    answerKey: "0.36", expectedReasoning: "Twelve tenths times three tenths equals thirty-six hundredths.",
    acceptedAnswerFormat: { format: "number", comparison: "exact", guidance: "Decimal or equivalent fraction." },
    review: { ...pending, status: "Reviewed", checks: allPassed, revision: 1, savedAt: "2026-04-19T09:00:00Z" },
  },
  {
    id: "whole-number-sum", topic: "Whole Numbers and Operations", itemGrade: 4, difficulty: "beginning",
    prompt: "What is 24,680 + 13,945?",
    competency: "Add multi-digit whole numbers with regrouping.",
    answerKey: "38,625", expectedReasoning: "Align place values, add from right to left, and regroup whenever a column totals ten or more.",
    acceptedAnswerFormat: { format: "number", comparison: "exact", guidance: "Whole number with optional thousands separators." },
    review: pending,
  },
  {
    id: "convert-length", topic: "Measurement", itemGrade: 5, difficulty: "developing",
    prompt: "How many centimeters are in 2.5 meters?",
    competency: "Convert lengths between meters and centimeters.",
    answerKey: "250 cm", expectedReasoning: "Each meter contains 100 centimeters, so multiply 2.5 by 100.",
    acceptedAnswerFormat: { format: "measurement", comparison: "exact", guidance: "Number in centimeters, with or without the unit." },
    review: pending,
  },
  {
    id: "name-polygon", topic: "Geometry", itemGrade: 5, difficulty: "beginning",
    prompt: "What is the name of a polygon with five sides?",
    competency: "Name polygons by the number of sides.",
    answerKey: "Pentagon", expectedReasoning: "A polygon with exactly five straight sides is a pentagon, even if its sides have different lengths.",
    acceptedAnswerFormat: { format: "shape-name", comparison: "reviewed-text", guidance: "Shape name as text." },
    review: pending,
  },
  {
    id: "continue-pattern", topic: "Patterns and Problem-Solving", itemGrade: 6, difficulty: "proficient",
    prompt: "A pattern starts with 7, 11, 15, 19. What comes next?",
    competency: "Extend a number pattern using its rule.",
    answerKey: "23 (assuming a constant difference)", expectedReasoning: "Each term increases by four. Add four to nineteen.",
    acceptedAnswerFormat: { format: "number", comparison: "exact", guidance: "Whole number." },
    review: {
      ...pending, status: "Revision needed", checks: { ...allPassed, wording: "Needs revision" },
      note: "Specify that the same difference continues before asking for the next term.", revision: 1, savedAt: "2026-04-20T09:30:00Z",
    },
  },
];
