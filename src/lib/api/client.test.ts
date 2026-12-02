import { describe, expect, it } from "vitest";

import { ApiError, errorCode, errorMessage } from "./client";

const id = "9ebf122f-a057-400f-82a5-95a3082d9e6b";

describe("errorMessage", () => {
  it("adds the error code of a failure on the server's side, to find it in the logs", () => {
    expect(errorMessage(new ApiError(502, "The payment could not be started", undefined, id))).toBe(
      "The payment could not be started (error code 9ebf122f)",
    );
  });

  it("adds it when the server could not be reached", () => {
    expect(errorMessage(new ApiError(0, "The server could not be reached", undefined, id))).toBe(
      "The server could not be reached (error code 9ebf122f)",
    );
  });

  it("adds none to an answer about what the admin did (4xx)", () => {
    expect(errorMessage(new ApiError(409, "The code is taken", undefined, id))).toBe("The code is taken");
    expect(errorCode(new ApiError(422, "x", undefined, id))).toBeUndefined();
  });
});
