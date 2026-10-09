import { describe, expect, it } from "vitest";
import { isAuthorizedBridgeRequest } from "@/lib/bridge-auth";

const req = (key?: string) =>
  new Request("http://x/api/whatsapp/send", { method: "POST", headers: key ? { "x-tools-key": key } : {} });

describe("x-tools-key check", () => {
  it("accepts the matching key", () => expect(isAuthorizedBridgeRequest(req("s3cret"), "s3cret")).toBe(true));
  it("rejects a wrong key", () => expect(isAuthorizedBridgeRequest(req("nope"), "s3cret")).toBe(false));
  it("rejects a missing key", () => expect(isAuthorizedBridgeRequest(req(), "s3cret")).toBe(false));
  it("rejects everything when BRIDGE_SECRET is unset", () =>
    expect(isAuthorizedBridgeRequest(req(""), undefined)).toBe(false));
});
