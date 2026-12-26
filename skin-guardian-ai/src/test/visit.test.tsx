import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import ScanPage from "@/pages/ScanPage";
import { parseResearch } from "@/services/research";

const response = {
  status: "consistent", top_class: "SCC", top_score: 0.65,
  scores: { AK: 0.05, BCC: 0.05, BKL: 0.05, DF: 0.05, MEL: 0.05, NV: 0.05, SCC: 0.65, VASC: 0.05 },
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("keeps all eight scores, ranks SCC first and withholds unstable results", () => {
  expect(parseResearch(response)).toHaveLength(8);
  expect(parseResearch(response)[0].key).toBe("SCC");
  expect(parseResearch({ ...response, status: "inconclusive", top_class: null, top_score: null })).toEqual([]);
});

it("rejects malformed, contradictory and legacy results", () => {
  for (const changes of [
    { scores: { MEL: 1 } }, { top_class: "BCC" }, { top_score: 0.2 },
    { scores: { ...response.scores, MEL: -1 } }, { scores: { ...response.scores, AK: 0.4 } },
    { risk_level: "low" }, { status: "inconclusive" },
  ]) expect(() => parseResearch({ ...response, ...changes })).toThrow();
});

it("prepares a printable summary without a scan and clears private data", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("print", vi.fn());
  render(<MemoryRouter><ScanPage /></MemoryRouter>);
  const button = screen.getByRole("button", { name: /print or save/i });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Where is/), { target: { value: "Left shoulder" } });
  fireEvent.click(screen.getByLabelText("Bleeding"));
  fireEvent.click(button);
  expect(window.print).toHaveBeenCalledOnce();
  expect(screen.getByRole("article")).toHaveTextContent("Left shoulder");
  expect(screen.getByRole("article")).toHaveTextContent("Bleeding");
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Clear all"));
  expect(screen.getByRole("article")).not.toHaveTextContent("Left shoulder");
});

it("requires consent and discards a delayed response after file replacement", async () => {
  let finish: (response: Response) => void;
  const pending = new Promise<Response>(resolve => { finish = resolve; });
  const fetch = vi.fn().mockReturnValue(pending);
  vi.stubGlobal("fetch", fetch);
  render(<MemoryRouter><ScanPage /></MemoryRouter>);
  fireEvent.click(screen.getByText(/Research lab/));
  const input = screen.getByLabelText("Dermoscopic research image");
  const file = new File(["test"], "private.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });
  const button = screen.getByText("Run research model");
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I have permission/));
  fireEvent.click(button);
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch.mock.calls[0][1].body.get("image").name).toBe("research-image");
  fireEvent.change(input, { target: { files: [] } });
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  finish({ ok: true, json: async () => response } as Response);
  await waitFor(() => expect(button).toBeDisabled());
  expect(screen.queryByText(/Average model scores/)).toBeNull();
});
