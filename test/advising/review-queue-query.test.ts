import { describe, expect, it } from "vitest";

import {
  parseReviewPage,
  parseReviewStatus,
  readReviewQueueFilters,
  reviewQueueHref,
} from "@/modules/advising/presentation/review-queue-query";

describe("review queue URL state", () => {
  it("whitelists status and degrades unknown values to all", () => {
    expect(parseReviewStatus("open")).toBe("open");
    expect(parseReviewStatus("in_review")).toBe("in_review");
    expect(parseReviewStatus("resolved")).toBe("resolved");
    expect(parseReviewStatus("bogus")).toBe("all");
    expect(parseReviewStatus(undefined)).toBe("all");
  });

  it("clamps a bad page and never exceeds the real page count", () => {
    expect(parseReviewPage("2")).toBe(2);
    expect(parseReviewPage("0")).toBe(1);
    expect(parseReviewPage("-4")).toBe(1);
    expect(parseReviewPage("abc")).toBe(1);
    expect(parseReviewPage("2.9")).toBe(2);
    expect(parseReviewPage(undefined)).toBe(1);
    expect(parseReviewPage("99", 3)).toBe(3);
    expect(parseReviewPage("0", 3)).toBe(1);
  });

  it("round-trips filters through the href and drops defaults", () => {
    expect(readReviewQueueFilters({ status: "resolved", page: "4" })).toEqual({
      status: "resolved",
      page: 4,
    });
    expect(readReviewQueueFilters({ status: "x", page: "x" })).toEqual({
      status: "all",
      page: 1,
    });
    expect(reviewQueueHref({ status: "open", page: 2 })).toBe(
      "/counselor/requests?status=open&page=2",
    );
    expect(reviewQueueHref({ status: "all", page: 1 })).toBe(
      "/counselor/requests",
    );
  });
});
