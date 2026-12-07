import {
  AxiomaticLayout,
  defineAxiomaticLayout,
  registerAuthoredComposition,
} from "@design-axioms/layout";

defineAxiomaticLayout();

Object.assign(window, {
  boundaryQualification: {
    AxiomaticLayout,
    defineAxiomaticLayout,
    register: registerAuthoredComposition,
  },
});
