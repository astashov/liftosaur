/* eslint-disable @typescript-eslint/no-explicit-any */
import "mocha";
import { expect } from "chai";
import * as Cookie from "cookie";
import JWT from "jsonwebtoken";
import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { getRawHandler } from "../lambda";
import { SessionCookie_renew, SessionCookie_RENEW_AFTER_SECONDS } from "../lambda/utils/sessionCookie";
import { buildMockDi } from "./utils/mockDi";
import { MockLogUtil } from "./utils/mockLogUtil";

const SECRET = "cookieSecret";
const NOW = Date.UTC(2026, 11, 18);
const HOUR = 60 * 60;
const OLD = SessionCookie_RENEW_AFTER_SECONDS + HOUR;

function token(ageSeconds: number, now: number = NOW, secret: string = SECRET): string {
  return JWT.sign({ userId: "user", iat: Math.floor(now / 1000) - ageSeconds }, secret);
}

describe("SessionCookie_renew", () => {
  it("re-signs an old session for the same user with a fresh issue time", () => {
    const parsed = Cookie.parse(SessionCookie_renew(`a=b; session=${token(OLD)}`, SECRET, NOW)!);
    const payload = JWT.verify(parsed.session!, SECRET) as { userId: string; iat: number };
    expect(payload.userId).to.equal("user");
    expect(payload.iat).to.equal(NOW / 1000);
    expect(parsed.Domain).to.equal(".liftosaur.com");
    expect(new Date(parsed.Expires!).getTime()).to.be.greaterThan(NOW + 400 * 24 * HOUR * 1000);
  });

  it("renews a session that has no issue time", () => {
    const header = `session=${JWT.sign({ userId: "user" }, SECRET, { noTimestamp: true })}`;
    expect(SessionCookie_renew(header, SECRET, NOW)).to.be.a("string");
  });

  it("leaves a recent session alone", () => {
    const header = `session=${token(SessionCookie_RENEW_AFTER_SECONDS - HOUR)}`;
    expect(SessionCookie_renew(header, SECRET, NOW)).to.equal(undefined);
  });

  it("issues nothing without a validly signed session", () => {
    expect(SessionCookie_renew(undefined, SECRET, NOW)).to.equal(undefined);
    expect(SessionCookie_renew("session=garbage", SECRET, NOW)).to.equal(undefined);
    expect(SessionCookie_renew(`session=${token(OLD, NOW, "other")}`, SECRET, NOW)).to.equal(undefined);
  });
});

describe("session cookie endpoints", () => {
  async function post(path: string, headers: Record<string, string>): Promise<APIGatewayProxyResult> {
    (global as any).__API_HOST__ = "https://www.liftosaur.com";
    (global as any).__HOST__ = "https://www.liftosaur.com";
    (global as any).__ENV__ = "prod";
    (global as any).__FULL_COMMIT_HASH__ = "abc123";
    (global as any).__COMMIT_HASH__ = "abc123";
    (global as any).Rollbar = { configure: () => undefined };
    const di = buildMockDi(new MockLogUtil(), async () => new Response());
    const event: APIGatewayProxyEvent = {
      body: JSON.stringify({ storageUpdate: {} }),
      headers,
      multiValueHeaders: {},
      httpMethod: "POST",
      isBase64Encoded: false,
      path,
      pathParameters: {},
      queryStringParameters: {},
      multiValueQueryStringParameters: {},
      stageVariables: {},
      requestContext: {} as any,
      resource: "",
    };
    return getRawHandler(() => di)(event, {});
  }

  it("/api/session/renew renews an old session", async () => {
    const result = await post("/api/session/renew", { Cookie: `session=${token(OLD, Date.now())}` });
    expect(result.statusCode).to.equal(200);
    expect(result.headers?.["set-cookie"]).to.match(/^session=.+HttpOnly/);
  });

  it("/api/session/renew sets no cookie for a recent session, a bearer token, or no session", async () => {
    const results = [
      await post("/api/session/renew", { Cookie: `session=${token(HOUR, Date.now())}` }),
      await post("/api/session/renew", { Authorization: `Bearer ${token(OLD, Date.now())}` }),
      await post("/api/session/renew", {}),
    ];
    expect(results.map((r) => r.statusCode)).to.eql([200, 200, 200]);
    expect(results.map((r) => r.headers?.["set-cookie"])).to.eql([undefined, undefined, undefined]);
  });

  it("/api/sync2 never sets a cookie", async () => {
    const result = await post("/api/sync2", { Cookie: `session=${token(OLD, Date.now())}` });
    expect(result.headers?.["set-cookie"]).to.equal(undefined);
  });
});
