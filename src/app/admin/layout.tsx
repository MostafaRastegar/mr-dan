import AdvisingLayout from "@/app/(advising)/layout";

/** Admin pages live outside the (advising) route group, so they re-export its
 *  shell to inherit the role-aware rail instead of rendering a second header. */
export default AdvisingLayout;
