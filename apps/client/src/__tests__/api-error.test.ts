import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { describe, expect, test } from "vitest";
import { apiError } from "@/lib/api-error";
import { mcpErrorCode } from "@/lib/mcp";
import { workError } from "@/lib/work-form";

function failure(status: number, data: unknown) {
  const headers = new AxiosHeaders();
  const response = { status, data, headers, statusText: "", config: { headers } } as AxiosResponse;
  return new AxiosError("Request failed", "ERR_BAD_REQUEST", response.config, null, response);
}

const current = failure(400, {
  code: "VALIDATION_ERROR",
  message: "Dados inválidos.",
  fieldErrors: [{ field: "title", message: "Informe o título." }],
});
const problem = failure(400, {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  code: "VALIDATION_ERROR",
  detail: "Dados inválidos.",
  traceId: "req-123",
  errors: [{ field: "title", message: "Informe o título." }],
});

describe("apiError", () => {
  test("reads the current error format", () => {
    expect(apiError(current)).toEqual({
      code: "VALIDATION_ERROR",
      message: "Dados inválidos.",
      fieldErrors: [{ field: "title", message: "Informe o título." }],
      traceId: undefined,
    });
  });

  test("reads Problem Details", () => {
    expect(apiError(problem)).toEqual({
      code: "VALIDATION_ERROR",
      message: "Dados inválidos.",
      fieldErrors: [{ field: "title", message: "Informe o título." }],
      traceId: "req-123",
    });
  });

  test("prefers the Problem Details fields when both are present", () => {
    const both = failure(409, { message: "antigo", detail: "novo", fieldErrors: [], errors: [{ field: "x", message: "y" }] });
    expect(apiError(both)).toMatchObject({ message: "novo", fieldErrors: [{ field: "x", message: "y" }] });
  });

  test.each([
    ["a network failure", new AxiosError("Network Error", "ERR_NETWORK")],
    ["a non-JSON body", failure(502, "<html>Bad Gateway</html>")],
    ["an empty body", failure(500, "")],
    ["a plain error", new Error("boom")],
    ["null", null],
  ])("yields an empty error for %s", (_, error) => {
    expect(apiError(error)).toEqual({ code: undefined, message: undefined, fieldErrors: [], traceId: undefined });
  });
});

describe("error messages in both formats", () => {
  test.each([["current", current], ["Problem Details", problem]])("workError shows the field errors (%s)", (_, error) => {
    expect(workError(error)).toBe("Informe o título.");
  });

  test.each([
    ["current", failure(422, { code: "SCOPE_INVALID", message: "Escopo inválido." })],
    ["Problem Details", failure(422, { code: "SCOPE_INVALID", detail: "Escopo inválido.", traceId: "req-9" })],
  ])("workError and mcpErrorCode read the message and code (%s)", (_, error) => {
    expect(workError(error)).toBe("Escopo inválido.");
    expect(mcpErrorCode(error)).toBe("SCOPE_INVALID");
  });
});
