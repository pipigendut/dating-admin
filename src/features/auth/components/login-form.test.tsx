// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithQuery } from "@/test/render";

import { LoginForm } from "./login-form";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams("next=/users"),
}));

type Reply = { status?: number; body: unknown };
/** Answers /api/auth/* calls from a table, recording what was sent. */
function stubAuthApi(replies: Record<string, Reply | Reply[]>) {
  const calls: { path: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace("/api/auth/", "");
      calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const entry = replies[path];
      const reply = Array.isArray(entry) ? entry.shift()! : entry;
      return Response.json(reply.body, { status: reply.status ?? 200 });
    }),
  );
  return calls;
}

async function submitPassword() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "admin@example.test" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginForm", () => {
  beforeEach(() => replace.mockReset());

  it("asks for a code after the password, then goes where the admin was heading", async () => {
    const calls = stubAuthApi({
      login: { body: { data: { setup_required: false } } },
      "2fa/verify": { body: { data: { admin: {} } } },
    });
    renderWithQuery(<LoginForm />);
    await submitPassword();

    const code = await screen.findByLabelText("Code from your authenticator app");
    fireEvent.change(code, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/users"));
    expect(calls.find((c) => c.path === "2fa/verify")?.body).toEqual({ code: "123456" });
  });

  it("can use a recovery code instead", async () => {
    const calls = stubAuthApi({
      login: { body: { data: { setup_required: false } } },
      "2fa/verify": { body: { data: { admin: {} } } },
    });
    renderWithQuery(<LoginForm />);
    await submitPassword();
    fireEvent.click(await screen.findByRole("button", { name: "Use a recovery code" }));
    fireEvent.change(screen.getByLabelText("Recovery code"), { target: { value: "ABCD-EFGH-IJKL" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(calls.find((c) => c.path === "2fa/verify")?.body).toEqual({ recovery_code: "ABCD-EFGH-IJKL" });
  });

  it("shows a wrong code and lets the admin try again", async () => {
    stubAuthApi({
      login: { body: { data: { setup_required: false } } },
      "2fa/verify": { status: 401, body: { message: "the code is incorrect" } },
    });
    renderWithQuery(<LoginForm />);
    await submitPassword();
    fireEvent.change(await screen.findByLabelText("Code from your authenticator app"), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("the code is incorrect");
    expect(screen.getByLabelText("Code from your authenticator app")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("goes back to the password when the second step expired", async () => {
    stubAuthApi({
      login: { body: { data: { setup_required: false } } },
      "2fa/verify": { status: 401, body: { message: "this sign-in step has expired; sign in again" } },
    });
    renderWithQuery(<LoginForm />);
    await submitPassword();
    fireEvent.change(await screen.findByLabelText("Code from your authenticator app"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));

    expect(await screen.findByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("sign in again");
  });

  it("sets 2FA up on the first sign-in and shows the recovery codes before continuing", async () => {
    const calls = stubAuthApi({
      login: { body: { data: { setup_required: true } } },
      "2fa/setup": {
        body: {
          data: { secret: "JBSWY3DPEHPK3PXP", otpauth_url: "otpauth://x", qr_code: "data:image/png;base64,AA==" },
        },
      },
      "2fa/activate": { body: { data: { admin: {}, recovery_codes: ["AAAA-BBBB-CCCC", "DDDD-EEEE-FFFF"] } } },
    });
    renderWithQuery(<LoginForm />);
    await submitPassword();

    expect(await screen.findByAltText("QR code for your authenticator app")).toBeInTheDocument();
    expect(screen.getByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Code from the app"), { target: { value: "654321" } });
    fireEvent.click(screen.getByRole("button", { name: "Turn on and sign in" }));

    expect(await screen.findByText("AAAA-BBBB-CCCC")).toBeInTheDocument();
    expect(calls.find((c) => c.path === "2fa/activate")?.body).toEqual({ code: "654321" });
    const cont = screen.getByRole("button", { name: "Continue" });
    expect(cont).toBeDisabled();
    expect(replace).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText("I saved these codes somewhere safe"));
    fireEvent.click(cont);
    expect(replace).toHaveBeenCalledWith("/users");
  });
});
