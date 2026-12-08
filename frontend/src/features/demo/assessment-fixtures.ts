import type { AssessmentTopic, ItemDifficultyTier, ItemGrade } from "@/lib/domain";
import type { AnswerFormat, EvaluationMode, ScriptedAnswer, TeacherAssessmentItem } from "./evaluation";
import type { ReasoningCaseId } from "./reasoning-fixtures";

type Options = {
  correctCase?: ReasoningCaseId;
  wrongCase?: ReasoningCaseId;
  extraOutcomes?: readonly ScriptedAnswer[];
  match?: ScriptedAnswer["misconception"];
  approx?: boolean;
  unresolved?: readonly string[];
  reason?: string;
};

function item(
  id: string, itemGrade: ItemGrade, difficulty: ItemDifficultyTier, prompt: string, answerKey: string,
  correct: readonly string[], incorrect: readonly string[], format: AnswerFormat = "number", options: Options = {},
): TeacherAssessmentItem {
  const outcomes: ScriptedAnswer[] = [
    { inputs: correct, verdict: "Correct", reasoningCase: options.correctCase },
    { inputs: incorrect, verdict: "Incorrect", reasoningCase: options.wrongCase, misconception: options.match },
    ...(options.extraOutcomes ?? []),
  ];
  if (options.unresolved) outcomes.push({ inputs: options.unresolved, verdict: "Unclear" });
  return {
    id, itemGrade, difficulty, prompt, answerKey, expectedReasoning: options.reason, outcomes,
    acceptedAnswerFormat: format === "shape-name" ? { format, comparison: "reviewed-text" }
      : options.approx ? { format, comparison: "approximate", tolerance: 0.01 }
      : { format, comparison: "exact" },
  };
}

export const assessmentItems: Readonly<Record<AssessmentTopic, readonly TeacherAssessmentItem[]>> = {
  "Whole Numbers and Operations": [
    item("wn-add", 5, "beginning", "What is 248 + 137?", "385", ["385","385.0"], ["384","386"]),
    item("wn-sub", 5, "beginning", "What is 704 − 258?", "446", ["446","446.0"], ["445","448"]),
    item("wn-add-again", 5, "beginning", "What is 529 + 86?", "615", ["615"], ["614"]),
    item("wn-multiply", 6, "developing", "What is 36 × 24?", "864", ["864"], ["863","840"]),
    item("wn-divide", 5, "developing", "What is 945 ÷ 15?", "63", ["63"], ["62","64"]),
    item("wn-order", 6, "proficient", "What is 48 + 6 × 27?", "210", ["210"], ["216"]),
    item("wn-parens", 6, "proficient", "What is (480 − 156) ÷ 9?", "36", ["36"], ["35"]),
    item("wn-boxes", 5, "proficient", "There are 18 pencils in each of 27 boxes. If 54 pencils are given away, how many are left?", "432", ["432"], ["486"]),
    item("wn-trip", 6, "proficient", "Each of 8 buses has 46 seats. If 291 people take seats, how many seats are empty?", "77", ["77"], ["76"]),
    item("wn-shares", 6, "proficient", "A class divides 576 stickers equally among 24 students. Each student gives away 7. How many does each have left?", "17", ["17"], ["24"]),
    item("wn-book", 6, "proficient", "A printer makes 35 books of 128 pages each. How many pages does it print?", "4,480", ["4,480","4480"], ["448"]),
    item("wn-extra", 6, "proficient", "What is 15 × (90 − 26)?", "960", ["960"], ["950"]),
  ],
  "Fractions": [
    item("add-unlike-fractions", 5, "beginning", "What is 1/2 + 1/4?", "3/4", ["3/4","0.75",".75","6/8","75/100"], ["2/6","1/6","0.76"], "number", {"correctCase":"score-60.01","wrongCase":"score-15","match":"proposed","reason":"Rewrite one half as two quarters, and add one more quarter."}),
    item("fr-subtract", 5, "beginning", "What is 5/8 − 1/8?", "1/2", ["1/2","4/8","0.5",".5"], ["3/8","1/8"], "number", {"correctCase":"score-92.5","wrongCase":"score-39.99","match":"weak","reason":"Subtract the numerators using the shared denominator, then simplify."}),
    item("fr-equivalent", 5, "beginning", "What is 2/4 in simplest form?", "1/2", ["1/2","0.5"], ["1/4","2/8"], "number", {"correctCase":"score-40","wrongCase":"score-39.99","match":"weak"}),
    item("fr-mixed", 6, "developing", "What is 1 1/2 + 2 1/4?", "3 3/4", ["3 3/4","15/4","3.75","3-3/4"], ["3 1/2","3 2/6"], "number", {
      correctCase: "score-80", wrongCase: "confidence-0.5999", match: "competing",
      reason: "Add the whole numbers, then use quarters to add the fractional parts.",
      extraOutcomes: [{ inputs: ["3.76"], verdict: "Incorrect", reasoningCase: "score-80" }],
    }),
    item("fr-product", 6, "developing", "What is 2/3 × 3/5?", "2/5", ["2/5","6/15","0.4"], ["1/5","6/8"], "number", {"correctCase":"score-80","wrongCase":"score-15","match":"weak"}),
    item("fr-quotient", 6, "proficient", "What is 3/4 ÷ 1/8?", "6", ["6","6.0"], ["3","1/6"]),
  ],
  "Decimals": [
    item("de-add", 5, "beginning", "What is 0.7 + 0.25?", "0.95", ["0.95",".95","95/100"], ["0.94","0.32"]),
    item("de-subtract", 5, "beginning", "What is 2.5 − 0.47?", "2.03", ["2.03","203/100"], ["2.07","2.02"]),
    item("de-product", 6, "developing", "What is 1.2 × 0.3?", "0.36", ["0.36",".36","36/100"], ["3.6","0.35"], "number", {"unresolved":["36 hundredths"],"reason":"Multiply twelve tenths by three tenths to get thirty-six hundredths."}),
    item("de-quotient", 6, "proficient", "What is 4.32 ÷ 0.12?", "36", ["36","36.0"], ["3.6"]),
  ],
  "Measurement": [
    item("me-length", 5, "beginning", "How many centimeters are in 2.5 meters?", "250 cm", ["250","250 cm","250cm","250 centimeters","250 centimetres"], ["25","250.01 cm","250 m"], "measurement"),
    item("me-mass", 5, "beginning", "How many grams are in 1.2 kilograms?", "1,200 g", ["1200","1200 g","1,200","1,200 g","1200 grams"], ["120 g"], "measurement"),
    item("me-approx", 5, "beginning", "The recorded length is about 2.50 m. Enter the approximate length in meters.", "2.50 m", ["2.49","2.49 m","2.5","2.50","2.5 m","2.50 m","2.51","2.51 m"], ["2.48","2.48 m","2.52","2.52 m"], "measurement", {"approx":true}),
    item("me-area", 6, "developing", "A rectangle is 12 cm long and 9 cm wide. What is its area in square centimeters?", "108 cm²", ["108","108 cm²","108 cm2","108 cm^2","108 square centimeters"], ["42","108 cm"], "measurement"),
    item("me-volume", 6, "proficient", "What is the volume in cubic centimeters of a box that is 5 cm long, 6 cm wide, and 7 cm high?", "210 cm³", ["210","210 cm³","210 cm3","210 cm^3"], ["18","210 cm²"], "measurement"),
  ],
  "Geometry": [
    item("ge-sides", 5, "beginning", "What is the name of a polygon with five sides?", "Pentagon", ["pentagon","a pentagon"], ["hexagon","square"], "shape-name", {"unresolved":["five-sided figure"]}),
    item("ge-square", 5, "beginning", "What is the name of a quadrilateral with four right angles and four equal sides?", "Square", ["square","a square"], ["rectangle","rhombus"], "shape-name"),
    item("ge-angles", 6, "developing", "How many degrees are in each angle of an equilateral triangle?", "60°", ["60","60°","60 degrees"], ["90","90 degrees"], "measurement"),
    item("ge-parallel", 6, "proficient", "What is the general name for a quadrilateral with two pairs of parallel sides?", "Parallelogram", ["parallelogram","a parallelogram"], ["trapezoid","pentagon"], "shape-name"),
  ],
  "Patterns and Problem-Solving": [
    item("pa-difference", 5, "beginning", "What comes next in the pattern 7, 11, 15, 19, …?", "23", ["23"], ["24"]),
    item("pa-double", 5, "beginning", "What comes next in the pattern 3, 6, 12, 24, …?", "48", ["48"], ["36"]),
    item("pa-steps", 6, "developing", "Each term is 3 more than twice the previous term. The first term is 2. What is the third term?", "17", ["17"], ["14"]),
    item("pa-tiles", 6, "proficient", "The first figure uses 5 tiles, and each new figure adds 4 tiles. How many tiles does the 15th figure use?", "61", ["61"], ["65"]),
  ],
};

export function scenarioMode(topic: AssessmentTopic): EvaluationMode {
  return topic === "Geometry" ? "heuristic" : "model";
}
