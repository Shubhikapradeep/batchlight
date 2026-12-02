import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SYNTHETIC_RESPONSES } from "@/fixtures/synthetic";
import type { VerifyClient, VerifyOutcome } from "@/lib/api/client";
import { LookupExperience } from "./LookupExperience";

function fakeClient(configured: boolean, outcome?: () => Promise<VerifyOutcome>): VerifyClient & { verify: ReturnType<typeof vi.fn> } {
  return {
    configured,
    verify: vi.fn(outcome ?? (async () => ({ kind: "not_configured" }) as VerifyOutcome)),
  };
}

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/product name/i), "Example Tablet 500");
  await user.type(screen.getByLabelText(/batch number/i), "SYN-24A-001");
}

describe("LookupExperience", () => {
  it("shows field errors, focuses the first one and makes no request", async () => {
    const user = userEvent.setup();
    const client = fakeClient(true);
    render(<LookupExperience client={client} />);
    await user.click(screen.getByRole("button", { name: /check official alerts/i }));
    expect(screen.getByText(/enter the product name/i)).toBeInTheDocument();
    expect(screen.getByText(/enter the batch number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/product name/i)).toHaveFocus();
    expect(screen.getByLabelText(/product name/i)).toHaveAttribute("aria-invalid", "true");
    expect(client.verify).not.toHaveBeenCalled();
  });

  it("says lookups are not connected and never shows a result or a scan", async () => {
    const user = userEvent.setup();
    const client = fakeClient(false);
    const { container } = render(<LookupExperience client={client} />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: /check official alerts/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/not connected yet/i);
    expect(screen.getByRole("alert")).toHaveTextContent(/no result has been given/i);
    expect(client.verify).not.toHaveBeenCalled();
    expect(container.querySelector('[data-state="scanning"]')).toBeNull();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  });

  it("scans only while the request is pending, then shows the result card", async () => {
    const user = userEvent.setup();
    let resolve!: (o: VerifyOutcome) => void;
    const client = fakeClient(true, () => new Promise<VerifyOutcome>((r) => (resolve = r)));
    const { container } = render(<LookupExperience client={client} />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: /check official alerts/i }));

    expect(container.querySelector('[data-state="scanning"]')).not.toBeNull();
    const busy = screen.getByRole("button", { name: /checking records/i });
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(busy).toHaveFocus();
    await user.click(busy);
    expect(client.verify).toHaveBeenCalledTimes(1);

    resolve({ kind: "ok", response: SYNTHETIC_RESPONSES.no_match_found_in_available_records });
    await waitFor(() => expect(container.querySelector('[data-state="result"]')).not.toBeNull());
    expect(screen.getByRole("heading", { name: /no matching alert in the records checked/i })).toBeInTheDocument();
    expect(screen.getByText(/does not mean the medicine is safe/i)).toBeInTheDocument();
    expect(client.verify).toHaveBeenCalledWith(
      expect.objectContaining({ product_name: "Example Tablet 500", batch: "SYN-24A-001", manufacturer: null }),
      expect.anything(),
    );
  });

  it("cancels with Escape and returns to idle", async () => {
    const user = userEvent.setup();
    const client = fakeClient(true, () => new Promise<VerifyOutcome>(() => {}));
    client.verify.mockImplementation(
      (_req: unknown, opts?: { signal?: AbortSignal }) =>
        new Promise<VerifyOutcome>((resolve) => opts?.signal?.addEventListener("abort", () => resolve({ kind: "aborted" }))),
    );
    const { container } = render(<LookupExperience client={client} />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: /check official alerts/i }));
    expect(container.querySelector('[data-state="scanning"]')).not.toBeNull();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(container.querySelector('[data-state="idle"]')).not.toBeNull());
    expect(screen.getByText("Check cancelled.")).toBeInTheDocument();
  });

  it("shows no result when the service sends an untrustworthy answer", async () => {
    const user = userEvent.setup();
    const client = fakeClient(true, async () => ({ kind: "invalid_response", issues: ["x"] }));
    const { container } = render(<LookupExperience client={client} />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: /check official alerts/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/could not trust/i));
    expect(container.querySelector('[data-state="result"]')).toBeNull();
  });
});
