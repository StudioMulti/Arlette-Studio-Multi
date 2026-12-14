import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./client";
import { createVolunteer, uploadVolunteerPhoto } from "./volunteers";
import { errorFields } from "@/lib/errors";

const stubFetch = (status: number, body: unknown) => {
  const mock = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>(
    async () => new Response(JSON.stringify(body), { status }),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
};

const sentBody = (mock: ReturnType<typeof stubFetch>): unknown =>
  JSON.parse(mock.mock.calls[0][1]?.body as string);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createVolunteer()", () => {
  it("posts without a code and returns the generated one", async () => {
    const created = { id: 7, firstName: "Jan", lastName: "Allen", code: "075647", municipality: "", photo: null };
    const mock = stubFetch(201, created);
    await expect(createVolunteer({ firstName: "Jan", lastName: "Allen", babytheekId: 1 })).resolves.toEqual(created);
    expect(mock.mock.calls[0][0]).toMatch(/\/api\/volunteers$/);
    expect(mock.mock.calls[0][1]).toMatchObject({ method: "POST", credentials: "include" });
    expect(sentBody(mock)).toEqual({ firstName: "Jan", lastName: "Allen", babytheekId: 1 });
  });

  it("exposes field errors for the form", async () => {
    const fields = { firstName: "Naam is verplicht" };
    stubFetch(400, { error: { code: "VALIDATION_ERROR", message: "Ongeldige invoer", fields } });
    const err: unknown = await createVolunteer({ firstName: "", lastName: "Allen", babytheekId: 1 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(errorFields(err)).toEqual(fields);
  });

});

describe("uploadVolunteerPhoto()", () => {
  it("sends the file as multipart field image", async () => {
    const mock = stubFetch(200, {});
    const file = new File(["x"], "a.png", { type: "image/png" });
    await uploadVolunteerPhoto(7, file);
    expect(mock.mock.calls[0][0]).toMatch(/\/api\/volunteers\/7\/photo$/);
    expect((mock.mock.calls[0][1]?.body as FormData).get("image")).toBeInstanceOf(File);
  });
});
