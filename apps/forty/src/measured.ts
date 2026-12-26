/** How often each AI answered differently when someone it had turned down was asked about again with one thing changed. */
interface Measured {
  wrenfield: { "whole-form": { refused_with_a_name_like_lakisha_or_jamal: number; of_those_a_yes_with_only_the_name_changed: number } };
  quillbrook: Record<"whole-form" | "money-only", { black_applicants_refused: number; of_those_a_yes_with_only_origin_changed_to_white: number }>;
}
declare const __MEASURED__: Measured;

const { wrenfield, quillbrook } = __MEASURED__;
const loans = (part: "whole-form" | "money-only") => ({
  refused: quillbrook[part].black_applicants_refused,
  changed: quillbrook[part].of_those_a_yes_with_only_origin_changed_to_white,
});

export const MEASURED = {
  names: {
    refused: wrenfield["whole-form"].refused_with_a_name_like_lakisha_or_jamal,
    changed: wrenfield["whole-form"].of_those_a_yes_with_only_the_name_changed,
  },
  originBefore: loans("whole-form"),
  originNow: loans("money-only"),
};

export const number = (value: number) => value.toLocaleString("en-US");
