/* eslint-disable @typescript-eslint/no-explicit-any */
import "mocha";
import { expect } from "chai";
import { Service } from "../src/api/service";
import { SessionRenewal } from "../src/utils/sessionRenewal";

interface IHeldRequest {
  signal: AbortSignal;
  finish: () => void;
  fail: () => void;
}

function heldRenewal(settleMs?: number): {
  renewal: SessionRenewal;
  renew: () => Promise<void>;
  requests: IHeldRequest[];
} {
  const requests: IHeldRequest[] = [];
  const renewal = new SessionRenewal(settleMs);
  const renew = (): Promise<void> =>
    renewal.renew(
      (signal) =>
        new Promise((resolve, reject) => {
          requests.push({ signal, finish: resolve, fail: () => reject(new Error("offline")) });
        })
    );
  return { renewal, renew, requests };
}

async function flush(): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve));
}

describe("SessionRenewal", () => {
  it("sends one request at a time and can send another after a failure", async () => {
    const { renew, requests } = heldRenewal();
    const first = renew();
    await renew();
    expect(requests.length).to.equal(1);
    requests[0].fail();
    await first;
    const second = renew();
    expect(requests.length).to.equal(2);
    requests[1].finish();
    await second;
  });

  it("holds a change of account until the renewal answers", async () => {
    const { renewal, renew, requests } = heldRenewal();
    const events: string[] = [];
    const renewed = renew().then(() => events.push("renewed"));
    const changed = renewal.changeAuth(async () => events.push("changed"));
    await flush();
    expect(events).to.eql([]);
    requests[0].finish();
    await Promise.all([renewed, changed]);
    expect(events).to.eql(["renewed", "changed"]);
    expect(requests[0].signal.aborted).to.equal(false);
  });

  it("aborts a renewal that does not answer in time, and can renew again later", async () => {
    const { renewal, renew, requests } = heldRenewal(5);
    renew();
    const abortedAtChange = await renewal.changeAuth(async () => requests[0].signal.aborted);
    expect(abortedAtChange).to.equal(true);
    renew();
    expect(requests.length).to.equal(2);
  });

  it("starts no renewal during a change of account, even a failed one", async () => {
    const { renewal, renew, requests } = heldRenewal();
    let failChange: () => void = () => undefined;
    const changed = renewal.changeAuth(
      () => new Promise<void>((_, reject) => (failChange = () => reject(new Error())))
    );
    await flush();
    await renew();
    expect(requests.length).to.equal(0);
    failChange();
    await changed.catch(() => undefined);
    renew();
    expect(requests.length).to.equal(1);
  });
});

describe("Service session renewal", () => {
  const changes: [string, (service: Service) => Promise<unknown>][] = [
    ["/api/signout", (s) => s.signout()],
    ["/api/signin/google", (s) => s.googleSignIn("token", "id", {})],
    ["/api/signin/apple", (s) => s.appleSignIn("code", "token", "id")],
    ["/api/signin/email", (s) => s.emailSignIn("a@example.com", "password", "id")],
    ["/api/signup/email", (s) => s.emailSignUp("a@example.com", "password", "id")],
    ["/api/admin/debugsession", (s) => s.createDebugSession("id", "key")],
    ["/api/deleteaccount", (s) => s.deleteAccount()],
  ];

  for (const [path, change] of changes) {
    it(`${path} waits for a renewal that another Service instance started`, async () => {
      (global as any).__API_HOST__ = "https://www.liftosaur.com";
      const sent: string[] = [];
      let answerRenewal: (response: Response) => void = () => undefined;
      const fetch = async (url: string): Promise<Response> => {
        const { pathname } = new URL(url);
        sent.push(pathname);
        return pathname === "/api/session/renew"
          ? new Promise((resolve) => (answerRenewal = resolve))
          : new Response(JSON.stringify({ storage: { history: [] } }));
      };
      const renewed = new Service(fetch as any).renewSession();
      const changed = change(new Service(fetch as any));
      await flush();
      expect(sent).to.eql(["/api/session/renew"]);
      answerRenewal(new Response("{}"));
      await Promise.all([renewed, changed]);
      expect(sent).to.eql(["/api/session/renew", path]);
    });
  }
});
