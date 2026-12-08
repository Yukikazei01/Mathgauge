import type { ScriptedAnswer } from "./evaluation";

export const testAnswers = {
  "add-unlike-fractions": answers(["3/4", "0.75", ".75", "6/8", "75/100"], ["2/6", "1/6", "0.76"]),
  "mixed-fraction-sum": answers(["3 3/4", "15/4", "3.75", "3-3/4"], ["3 1/2", "3 2/6", "3.76"]),
  "compare-decimals": answers(["0.5", ".5", "0.50", "1/2"], ["0.35", ".35"]),
  "hundredths-product": answers(["0.36", ".36", "36/100", "36 hundredths"], ["3.6", "0.35"]),
  "whole-number-sum": answers(["38,625", "38625"], ["38,624", "38624", "37625"]),
  "convert-length": answers(["250", "250 cm", "250cm", "250 centimeters", "250 centimetres"], ["25", "250.01 cm", "250 m"]),
  "name-polygon": answers(["pentagon", "a pentagon"], ["hexagon", "square"]),
  "continue-pattern": answers(["23"], ["20", "24"]),
};

function answers(correct: readonly string[], incorrect: readonly string[]): readonly ScriptedAnswer[] {
  return [{ inputs: correct, verdict: "Correct" }, { inputs: incorrect, verdict: "Incorrect" }];
}
