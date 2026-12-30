/* eslint-disable @typescript-eslint/no-explicit-any */
import "mocha";
import { expect } from "chai";
import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { getRawHandler, IHandler } from "../lambda";
import { mcpTools } from "../lambda/mcp/tools";
import { EQUIPMENT_WRITABLE_FIELDS } from "../lambda/utils/apiv1Equipment";
import { EXERCISE_DATA_WRITABLE_FIELDS } from "../lambda/utils/apiv1ExerciseData";
import { buildMockDi, IMockDI } from "./utils/mockDi";
import { MockLogUtil } from "./utils/mockLogUtil";
import { UserDao, userTableNames } from "../lambda/dao/userDao";
import { ICollectionVersions } from "../src/models/versionTracker";
import { freeUsersTableNames } from "../lambda/dao/freeUserDao";
import { OauthDao } from "../lambda/dao/oauthDao";
import { ApiKeyDao } from "../lambda/dao/apiKeyDao";
import { Storage_getDefault } from "../src/models/storage";
import { MockFetch } from "./utils/mockFetch";
import { FollowDao } from "../lambda/dao/followDao";
import { FriendsFixtures_record } from "./friendsFixtures";
import { Program_create } from "../src/models/program";
import { PlannerProgram_evaluateText } from "../src/pages/planner/models/plannerProgram";
import { IHistoryRecord } from "../src/types";
import sinon from "sinon";
import JWT from "jsonwebtoken";

function buildMcpEvent(body: unknown, headers?: Record<string, string>): APIGatewayProxyEvent {
  return {
    body: JSON.stringify(body),
    headers: headers || {},
    multiValueHeaders: {},
    httpMethod: "POST",
    isBase64Encoded: false,
    path: "/mcp",
    pathParameters: {},
    queryStringParameters: {},
    multiValueQueryStringParameters: {},
    stageVariables: {},
    requestContext: {} as any,
    resource: "",
  };
}

function buildEvent(args: {
  method: string;
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: string;
}): APIGatewayProxyEvent {
  return {
    body: args.body ?? null,
    headers: args.headers || {},
    multiValueHeaders: {},
    httpMethod: args.method,
    isBase64Encoded: false,
    path: args.path,
    pathParameters: {},
    queryStringParameters: args.query || {},
    multiValueQueryStringParameters: {},
    stageVariables: {},
    requestContext: {} as any,
    resource: "",
  };
}

function jsonRpc(method: string, params?: Record<string, unknown>): object {
  return { jsonrpc: "2.0", id: 1, method, params };
}

function toolCall(name: string, args?: Record<string, unknown>): object {
  return jsonRpc("tools/call", { name, arguments: args || {} });
}

function parseBody(result: APIGatewayProxyResult): any {
  return JSON.parse(result.body);
}

describe("MCP", () => {
  let sandbox: sinon.SinonSandbox;
  let di: IMockDI;
  let handler: IHandler;
  let userId: string;

  beforeEach(async () => {
    (global as any).__API_HOST__ = "https://www.liftosaur.com";
    (global as any).__HOST__ = "https://www.liftosaur.com";
    (global as any).__ENV__ = "prod";
    (global as any).__FULL_COMMIT_HASH__ = "abc123";
    (global as any).__COMMIT_HASH__ = "abc123";
    (global as any).Rollbar = { configure: () => undefined };

    sandbox = sinon.createSandbox();
    let ts = 1000000;
    sandbox.stub(Date, "now").callsFake(() => {
      ts += 1;
      return ts;
    });

    const storage = Storage_getDefault();
    userId = storage.tempUserId;
    storage.subscription = { apple: [], google: [], key: "test-sub-key" };

    const log = new MockLogUtil();
    const mockFetch = new MockFetch(userId, []);
    di = buildMockDi(log, mockFetch.fetch.bind(mockFetch));
    handler = getRawHandler(() => di);
    mockFetch.handler = handler;

    di.dynamo.addMockData({
      [userTableNames.prod.users]: {
        [JSON.stringify({ id: userId })]: {
          id: userId,
          email: "test@example.com",
          createdAt: Date.now(),
          storage,
        },
      },
      [freeUsersTableNames.prod.freeUsers]: {
        [JSON.stringify({ id: userId })]: {
          id: userId,
          key: "test-sub-key",
          isClaimed: true,
          expires: Date.now() + 999999999,
        },
      },
    });
  });

  afterEach(() => {
    sandbox.restore();
  });

  const ctx = { getRemainingTimeInMillis: () => 10000 };

  async function createOauthToken(): Promise<string> {
    const oauthDao = new OauthDao(di);
    const token = await oauthDao.createToken("test-client", userId);
    return token.token;
  }

  async function createApiKey(): Promise<string> {
    const apiKeyDao = new ApiKeyDao(di);
    const apiKey = await apiKeyDao.create(userId, "test-key");
    return apiKey.key;
  }

  function authHeaders(token: string): Record<string, string> {
    return { Authorization: `Bearer ${token}` };
  }

  describe("protocol", () => {
    it("handles initialize", async () => {
      const result = await handler(buildMcpEvent(jsonRpc("initialize")), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.serverInfo.name).to.equal("liftosaur-mcp");
      expect(body.result.protocolVersion).to.be.a("string");
    });

    it("handles notifications/initialized", async () => {
      const result = await handler(buildMcpEvent(jsonRpc("notifications/initialized")), ctx);
      expect(result.statusCode).to.equal(202);
    });

    it("handles ping", async () => {
      const result = await handler(buildMcpEvent(jsonRpc("ping")), ctx);
      expect(result.statusCode).to.equal(200);
      expect(parseBody(result).result).to.deep.equal({});
    });

    it("handles tools/list", async () => {
      const result = await handler(buildMcpEvent(jsonRpc("tools/list")), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      const toolNames = body.result.tools.map((t: any) => t.name);
      expect(toolNames).to.include("list_programs");
      expect(toolNames).to.include("get_history");
      expect(toolNames).to.include("run_playground");
      expect(toolNames).to.include("get_liftoscript_reference");
      expect(toolNames).to.include.members([
        "get_liftograph_reference",
        "list_dashboards",
        "get_dashboard",
        "run_dashboard",
        "create_dashboard",
        "update_dashboard",
        "delete_dashboard",
      ]);
      for (const tool of body.result.tools) {
        expect(tool.outputSchema?.type).to.equal("object");
      }
    });

    it("returns error for unknown method", async () => {
      const result = await handler(buildMcpEvent(jsonRpc("unknown/method")), ctx);
      expect(result.statusCode).to.equal(200);
      expect(parseBody(result).error.code).to.equal(-32601);
    });

    it("rejects invalid JSON-RPC", async () => {
      const result = await handler(buildMcpEvent({ not: "jsonrpc" }), ctx);
      expect(result.statusCode).to.equal(400);
    });
  });

  describe("oauth authorize consent", () => {
    async function registerClient(redirectUri = "https://client.example/cb"): Promise<string> {
      const client = await new OauthDao(di).createClient([redirectUri], "Test MCP Client");
      return client.clientId;
    }

    function sessionCookie(id: string): string {
      return `session=${JWT.sign({ userId: id }, "cookieSecret")}`;
    }

    function authorizeQuery(clientId: string, redirectUri = "https://client.example/cb"): Record<string, string> {
      return {
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        code_challenge: "abc123challenge",
        code_challenge_method: "S256",
        state: "xyz",
      };
    }

    function extractConsentToken(html: string): string {
      const match = html.match(/name="consent_token" value="([^"]+)"/);
      if (!match) {
        throw new Error("No consent_token in page");
      }
      return match[1];
    }

    async function getConsentPage(clientId: string, redirectUri?: string): Promise<APIGatewayProxyResult> {
      return handler(
        buildEvent({
          method: "GET",
          path: "/oauth/authorize",
          query: authorizeQuery(clientId, redirectUri),
          headers: { Cookie: sessionCookie(userId) },
        }),
        ctx
      );
    }

    function postConsent(
      consentToken: string | undefined,
      decision: string,
      cookie?: string
    ): Promise<APIGatewayProxyResult> {
      const params = new URLSearchParams();
      if (consentToken != null) {
        params.set("consent_token", consentToken);
      }
      params.set("decision", decision);
      return handler(
        buildEvent({
          method: "POST",
          path: "/oauth/authorize",
          headers: {
            Cookie: cookie ?? sessionCookie(userId),
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params.toString(),
        }),
        ctx
      );
    }

    it("redirects an unauthenticated user to login without minting anything", async () => {
      const clientId = await registerClient();
      const result = await handler(
        buildEvent({ method: "GET", path: "/oauth/authorize", query: authorizeQuery(clientId) }),
        ctx
      );
      expect(result.statusCode).to.equal(302);
      expect(result.headers!.location).to.include("/login?url=");
    });

    it("GET renders a consent page and does NOT mint a code", async () => {
      const clientId = await registerClient();
      const result = await getConsentPage(clientId);
      expect(result.statusCode).to.equal(200);
      expect(result.headers!["content-type"]).to.include("text/html");
      expect(result.body).to.include("Test MCP Client");
      // The whole point: a GET must not produce a redirect back to the client with a code.
      expect(result.body).to.not.include("code=");
      expect(result.headers!.location).to.equal(undefined);
    });

    it("GET consent page surfaces the redirect host and an unverified warning", async () => {
      // Client name is self-asserted, so the page must show where the code
      // actually goes plus a caution that the name isn't verified.
      const clientId = await registerClient("https://evil.example/cb");
      const result = await getConsentPage(clientId, "https://evil.example/cb");
      expect(result.body).to.include("evil.example");
      expect(result.body.toLowerCase()).to.include("verified");
    });

    it("GET consent page forbids framing (anti-clickjacking)", async () => {
      const clientId = await registerClient();
      const result = await getConsentPage(clientId);
      expect(result.headers!["x-frame-options"]).to.equal("DENY");
      expect(result.headers!["content-security-policy"]).to.include("frame-ancestors 'none'");
    });

    it("POST allow mints a code and redirects to the client with state", async () => {
      const clientId = await registerClient();
      const page = await getConsentPage(clientId);
      const token = extractConsentToken(page.body);
      const result = await postConsent(token, "allow");
      expect(result.statusCode).to.equal(302);
      const loc = new URL(result.headers!.location as string);
      expect(loc.origin + loc.pathname).to.equal("https://client.example/cb");
      expect(loc.searchParams.get("code")).to.be.a("string").and.not.empty;
      expect(loc.searchParams.get("state")).to.equal("xyz");
    });

    it("POST deny redirects with access_denied and no code", async () => {
      const clientId = await registerClient();
      const page = await getConsentPage(clientId);
      const token = extractConsentToken(page.body);
      const result = await postConsent(token, "deny");
      expect(result.statusCode).to.equal(302);
      const loc = new URL(result.headers!.location as string);
      expect(loc.searchParams.get("error")).to.equal("access_denied");
      expect(loc.searchParams.get("code")).to.equal(null);
    });

    it("POST rejects a forged/unsigned consent token", async () => {
      const forged = JWT.sign(
        {
          userId,
          clientId: "whatever",
          redirectUri: "https://client.example/cb",
          codeChallenge: "x",
          codeChallengeMethod: "S256",
        },
        "wrong-secret"
      );
      const result = await postConsent(forged, "allow");
      expect(result.statusCode).to.equal(400);
      expect(parseBody(result).error).to.equal("invalid_request");
    });

    it("POST rejects a valid token replayed under a different session (CSRF binding)", async () => {
      const clientId = await registerClient();
      const page = await getConsentPage(clientId);
      const token = extractConsentToken(page.body);
      // Attacker's own valid session, victim-issued token.
      const result = await postConsent(token, "allow", sessionCookie("someone-else"));
      expect(result.statusCode).to.equal(401);
      expect(parseBody(result).error).to.equal("access_denied");
    });

    it("POST rejects the consent token being used as its own session cookie", async () => {
      const clientId = await registerClient();
      const page = await getConsentPage(clientId);
      const token = extractConsentToken(page.body);
      // The consent token carries userId; if it were signed with the raw cookie
      // secret it would also validate as a session. Submitting it in both slots
      // must fail - the derived signing key makes it invalid as a session cookie.
      const result = await postConsent(token, "allow", `session=${token}`);
      expect(result.statusCode).to.equal(401);
      expect(parseBody(result).error).to.equal("access_denied");
    });

    it("POST rejects a missing consent token", async () => {
      const result = await postConsent(undefined, "allow");
      expect(result.statusCode).to.equal(400);
    });
  });

  describe("auth", () => {
    it("rejects tool call without auth token", async () => {
      const result = await handler(buildMcpEvent(toolCall("list_programs")), ctx);
      expect(result.statusCode).to.equal(401);
    });

    it("rejects tool call with invalid token", async () => {
      const result = await handler(buildMcpEvent(toolCall("list_programs"), authHeaders("lftot_invalid")), ctx);
      expect(result.statusCode).to.equal(401);
    });

    it("rejects tool call when user has no subscription", async () => {
      const token = await createOauthToken();
      await di.dynamo.remove({ tableName: freeUsersTableNames.prod.freeUsers, key: { id: userId } });
      const user = await di.dynamo.get<any>({ tableName: userTableNames.prod.users, key: { id: userId } });
      user.storage.subscription = {};
      await di.dynamo.put({ tableName: userTableNames.prod.users, item: user });

      const result = await handler(buildMcpEvent(toolCall("list_programs"), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("subscription required");
    });

    it("returns 401 with WWW-Authenticate header", async () => {
      const result = await handler(buildMcpEvent(toolCall("list_programs")), ctx);
      expect(result.statusCode).to.equal(401);
      expect(result.headers!["www-authenticate"]).to.include("/.well-known/oauth-protected-resource/mcp");
    });

    it("serves protected resource metadata for /mcp at the root and at the path-suffixed URL", async () => {
      for (const path of ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"]) {
        const result = await handler(buildEvent({ method: "GET", path }), ctx);
        expect(result.statusCode).to.equal(200);
        expect(JSON.parse(result.body).resource).to.match(/\/mcp$/);
      }
    });

    it("authenticates a tool call with an API key", async () => {
      const apiKey = await createApiKey();
      const result = await handler(buildMcpEvent(toolCall("list_programs"), authHeaders(apiKey)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
    });

    it("rejects tool call with invalid API key", async () => {
      const result = await handler(buildMcpEvent(toolCall("list_programs"), authHeaders("lftsk_invalid")), ctx);
      expect(result.statusCode).to.equal(401);
    });

    it("rejects tool call with API key when user has no subscription", async () => {
      const apiKey = await createApiKey();
      await di.dynamo.remove({ tableName: freeUsersTableNames.prod.freeUsers, key: { id: userId } });
      const user = await di.dynamo.get<any>({ tableName: userTableNames.prod.users, key: { id: userId } });
      user.storage.subscription = {};
      await di.dynamo.put({ tableName: userTableNames.prod.users, item: user });

      const result = await handler(buildMcpEvent(toolCall("list_programs"), authHeaders(apiKey)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("subscription required");
    });

    // storage.subscription.key is server-derived and never persisted, so a valid free user's server-read storage
    // has no key. Entitlement must still be granted from the lftFreeUsers row via OAuth.
    it("grants access via a valid free-user key when storage.subscription.key is absent", async () => {
      const token = await createOauthToken();
      const user = await di.dynamo.get<any>({ tableName: userTableNames.prod.users, key: { id: userId } });
      user.storage.subscription = { apple: [], google: [] };
      await di.dynamo.put({ tableName: userTableNames.prod.users, item: user });

      const result = await handler(buildMcpEvent(toolCall("list_programs"), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
    });

    it("grants access via a valid free-user key with an API key when storage.subscription.key is absent", async () => {
      const apiKey = await createApiKey();
      const user = await di.dynamo.get<any>({ tableName: userTableNames.prod.users, key: { id: userId } });
      user.storage.subscription = { apple: [], google: [] };
      await di.dynamo.put({ tableName: userTableNames.prod.users, item: user });

      const result = await handler(buildMcpEvent(toolCall("list_programs"), authHeaders(apiKey)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
    });

    // An expired free-user row must NOT grant access, even though the row exists.
    it("rejects when the free-user key is expired and storage has no receipts", async () => {
      const token = await createOauthToken();
      await di.dynamo.put({
        tableName: freeUsersTableNames.prod.freeUsers,
        item: { id: userId, key: "test-sub-key", isClaimed: true, expires: Date.now() - 1 },
      });
      const user = await di.dynamo.get<any>({ tableName: userTableNames.prod.users, key: { id: userId } });
      user.storage.subscription = { apple: [], google: [] };
      await di.dynamo.put({ tableName: userTableNames.prod.users, item: user });

      const result = await handler(buildMcpEvent(toolCall("list_programs"), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("subscription required");
    });
  });

  describe("unauthenticated tools", () => {
    it("returns liftoscript reference", async () => {
      const result = await handler(buildMcpEvent(toolCall("get_liftoscript_reference")), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.content[0].text).to.include("Liftoscript");
      expect(body.result.structuredContent.text).to.include("Liftoscript");
    });

    it("returns program design guide", async () => {
      const result = await handler(buildMcpEvent(toolCall("get_program_design_guide")), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.content[0].text).to.include("Program Design Guide");
    });

    it("returns liftograph reference", async () => {
      const result = await handler(buildMcpEvent(toolCall("get_liftograph_reference")), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.content[0].text).to.include("Liftograph Reference");
    });

    it("returns liftohistory reference", async () => {
      const result = await handler(buildMcpEvent(toolCall("get_liftohistory_reference")), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.content[0].text).to.include("Liftohistory");
    });

    it("returns liftoscript examples", async () => {
      const result = await handler(buildMcpEvent(toolCall("get_liftoscript_examples")), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.content[0].text).to.include("Liftoscript");
    });

    it("lists exercises", async () => {
      const result = await handler(buildMcpEvent(toolCall("list_exercises")), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.content[0].text).to.include("Squat");
    });

    it("lists builtin programs", async () => {
      const result = await handler(buildMcpEvent(toolCall("list_builtin_programs")), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.content[0].text.length).to.be.greaterThan(0);
    });

    it("returns error for nonexistent builtin program", async () => {
      const result = await handler(buildMcpEvent(toolCall("get_builtin_program", { id: "nonexistent" })), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
    });
  });

  describe("dashboards", () => {
    let token: string;

    beforeEach(async () => {
      token = await createOauthToken();
    });

    it("previews and creates a dashboard, and shows compile errors with the reference hint", async () => {
      const text = "calendar / range: 1m";
      const preview = await handler(buildMcpEvent(toolCall("run_dashboard", { text }), authHeaders(token)), ctx);
      const previewData = JSON.parse(parseBody(preview).result.content[0].text);
      expect(previewData.widgets[0]).to.deep.include({ kind: "calendar", total: 0 });

      const created = await handler(
        buildMcpEvent(toolCall("create_dashboard", { name: "Mine", text }), authHeaders(token)),
        ctx
      );
      const createdData = JSON.parse(parseBody(created).result.content[0].text);
      expect(createdData).to.deep.include({ name: "Mine", isCurrent: true });

      const bad = await handler(
        buildMcpEvent(
          toolCall("create_dashboard", { name: "Bad", text: "value / source: stats(steps)" }),
          authHeaders(token)
        ),
        ctx
      );
      const badBody = parseBody(bad);
      expect(badBody.result.isError).to.equal(true);
      expect(badBody.result.content[0].text).to.include("Line 1, col 17: Unknown stat 'steps'");
      expect(badBody.result.content[0].text).to.include("get_liftograph_reference");
    });
  });

  describe("programs", () => {
    let token: string;

    beforeEach(async () => {
      token = await createOauthToken();
    });

    it("lists empty programs", async () => {
      const result = await handler(buildMcpEvent(toolCall("list_programs"), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
    });

    it("creates a program", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const result = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Test Program", text: programText }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
      const data = JSON.parse(body.result.content[0].text);
      expect(data.id).to.be.a("string");
      expect(data.stats).to.not.be.undefined;
      expect(body.result.structuredContent.id).to.equal(data.id);
    });

    it("creates and gets a program", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const createResult = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Test Program", text: programText }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const getResult = await handler(
        buildMcpEvent(toolCall("get_program", { id: createData.id }), authHeaders(token)),
        ctx
      );
      expect(getResult.statusCode).to.equal(200);
      const getData = JSON.parse(parseBody(getResult).result.content[0].text);
      expect(getData.name).to.equal("Test Program");
      expect(getData.text).to.include("Squat");
    });

    it("updates a program", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const createResult = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Test Program", text: programText }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const updatedText = "# Week 1\n## Day 1\nSquat / 5x5 / 185lb / progress: lp(10lb)";
      const updateResult = await handler(
        buildMcpEvent(
          toolCall("update_program", { id: createData.id, text: updatedText, name: "Updated Program" }),
          authHeaders(token)
        ),
        ctx
      );
      expect(updateResult.statusCode).to.equal(200);
      const updateBody = parseBody(updateResult);
      expect(updateBody.result.isError).to.be.undefined;
      const updateData = JSON.parse(updateBody.result.content[0].text);
      expect(updateData.stats).to.not.be.undefined;
    });

    it("accepts programText as an alias for text in create_program", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const result = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Test Program", programText }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
      expect(JSON.parse(body.result.content[0].text).id).to.be.a("string");
    });

    it("returns a tool error when create_program has no text", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Test Program" }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("'text'");
    });

    it("accepts programText as an alias for text in update_program", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const createResult = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Test Program", text: programText }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const updatedText = "# Week 1\n## Day 1\nSquat / 5x5 / 185lb / progress: lp(10lb)";
      const updateResult = await handler(
        buildMcpEvent(toolCall("update_program", { id: createData.id, programText: updatedText }), authHeaders(token)),
        ctx
      );
      expect(updateResult.statusCode).to.equal(200);
      expect(parseBody(updateResult).result.isError).to.be.undefined;

      const getResult = await handler(
        buildMcpEvent(toolCall("get_program", { id: createData.id }), authHeaders(token)),
        ctx
      );
      expect(JSON.parse(parseBody(getResult).result.content[0].text).text).to.include("5x5");
    });

    it("returns a tool error when update_program has no text", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const createResult = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Test Program", text: programText }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const result = await handler(
        buildMcpEvent(toolCall("update_program", { id: createData.id }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("'text'");
    });

    it("keeps a vector clock on the planner after an update, attributed to the MCP client", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const createResult = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Test Program", text: programText }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const updatedText = "# Week 1\n## Day 1\nSquat / 5x5 / 185lb / progress: lp(10lb)";
      await handler(
        buildMcpEvent(toolCall("update_program", { id: createData.id, text: updatedText }), authHeaders(token)),
        ctx
      );

      const user = await new UserDao(di).getLimitedById(userId);
      const programVersions = (user!.storage._versions!.programs as ICollectionVersions).items!;
      const planner = Object.values(programVersions)[0] as any;
      // A bare timestamp here means the clock was destroyed: every device's counter resets to 0, and a
      // replica holding a pre-reset count then outranks the server forever.
      expect(planner.planner.vc).to.be.an("object");
      expect(Object.keys(planner.planner.vc)).to.have.length(1);
      expect(Object.keys(planner.planner.vc)[0]).to.match(/^mcp_|^api_/);
    });

    it("deletes a program", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const createResult = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Test Program", text: programText }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const deleteResult = await handler(
        buildMcpEvent(toolCall("delete_program", { id: createData.id }), authHeaders(token)),
        ctx
      );
      expect(deleteResult.statusCode).to.equal(200);
      expect(parseBody(deleteResult).result.isError).to.be.undefined;
    });

    it("returns error for invalid program syntax", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("create_program", { name: "Bad", text: "not valid liftoscript" }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
    });

    it("returns error for unknown tool", async () => {
      const result = await handler(buildMcpEvent(toolCall("nonexistent_tool"), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      expect(parseBody(result).error.code).to.equal(-32602);
    });
  });

  describe("history", () => {
    let token: string;

    beforeEach(async () => {
      token = await createOauthToken();
    });

    it("returns empty history", async () => {
      const result = await handler(buildMcpEvent(toolCall("get_history"), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      expect(parseBody(result).result.isError).to.be.undefined;
    });

    it("creates a history record", async () => {
      const historyText = `2025-03-01 10:00:00 +00:00 / exercises: {\n  Squat / 3x5 100lb\n}`;
      const result = await handler(
        buildMcpEvent(toolCall("create_history_record", { text: historyText }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
      const data = JSON.parse(body.result.content[0].text);
      expect(data.id).to.be.a("number");
    });

    it("creates and deletes a history record", async () => {
      const historyText = `2025-03-01 10:00:00 +00:00 / exercises: {\n  Squat / 3x5 100lb\n}`;
      const createResult = await handler(
        buildMcpEvent(toolCall("create_history_record", { text: historyText }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const deleteResult = await handler(
        buildMcpEvent(toolCall("delete_history_record", { id: String(createData.id) }), authHeaders(token)),
        ctx
      );
      expect(deleteResult.statusCode).to.equal(200);
      expect(parseBody(deleteResult).result.isError).to.be.undefined;
    });

    it("returns error for invalid history text", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("create_history_record", { text: "not valid" }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
    });
  });

  describe("live workout", () => {
    const text = `# Week 1
## Push
Bench Press / 1x5 100lb, 1x5+ 100lb @8+ / warmup: 1x5 45lb / progress: lp(5lb)
Lateral Raise / 2x12 20lb / warmup: none
## Pull
Bent Over Row / 3x5 90lb`;
    let token: string;
    let programId: string;

    beforeEach(async () => {
      token = await createOauthToken();
      programId = (await call("create_program", { name: "Sample", text })).id;
    });

    async function rawCall(name: string, args?: Record<string, unknown>): Promise<any> {
      const result = await handler(buildMcpEvent(toolCall(name, args), authHeaders(token)), ctx);
      return parseBody(result).result;
    }

    async function call(name: string, args?: Record<string, unknown>): Promise<any> {
      const result = await rawCall(name, args);
      expect(result.isError, result.content[0].text).to.be.undefined;
      return result.structuredContent;
    }

    async function errorOf(name: string, args?: Record<string, unknown>): Promise<string> {
      const result = await rawCall(name, args);
      expect(result.isError).to.equal(true);
      return result.content[0].text;
    }

    async function updateLiveWorkout(update: (progress: IHistoryRecord) => IHistoryRecord): Promise<void> {
      const userDao = new UserDao(di);
      const user = (await userDao.getLimitedById(userId))!;
      user.storage.progress = [update(user.storage.progress![0])];
      await userDao.store(user);
    }

    it("runs a workout from start to finish and moves the program on", async () => {
      const { resumed, workout } = await call("start_workout", { programId });
      expect(resumed).to.equal(false);
      expect(workout.dayName).to.equal("Push");
      const [first, second] = workout.entries[0].sets;

      const { workout: logged } = await call("log_sets", {
        sets: [
          { setId: first.setId, completed: {} },
          { setId: second.setId, completed: { reps: 7, rir: 2 } },
        ],
      });
      expect(logged.completedSets).to.equal(2);
      expect(logged.totalSets).to.equal(4);
      expect(logged.entries.map((e: any) => e.name)).to.deep.equal(["Bench Press"]);
      expect(logged.entries[0].sets.map((s: any) => s.completed)).to.deep.equal([
        { reps: 5, weight: "100lb" },
        { reps: 7, weight: "100lb", rpe: 8 },
      ]);

      const finished = await call("finish_workout", { startTime: workout.startTime });
      expect(finished.workout.nextDay.dayName).to.equal("Pull");
      expect((await call("finish_workout", { startTime: workout.startTime })).workout.id).to.equal(finished.workout.id);
      const history = await call("get_history");
      expect(history.records.length).to.equal(1);
      const program = await call("get_program", { id: programId });
      expect(program.text).to.include("105lb");
      expect((await call("get_current_workout")).workout).to.equal(null);
    });

    it("returns the running workout when it is started again, and refuses another day", async () => {
      const { workout } = await call("start_workout", { programId });
      const again = await call("start_workout", { programId });
      expect(again.resumed).to.equal(true);
      expect(again.workout.startTime).to.equal(workout.startTime);
      expect(await errorOf("start_workout", { programId, week: 1, dayInWeek: 2 })).to.include("already in progress");
    });

    it("leaves out empty and repeated fields", async () => {
      const { workout } = await call("start_workout", { programId });
      const [bench, raise] = workout.entries;
      expect(bench.warmupSets.length).to.equal(1);
      expect(raise).to.not.have.any.keys("warmupSets", "imageUrl", "notes", "hasUpdateScript");
      const { setId: _raiseId, ...raiseSet } = raise.sets[0];
      expect(raiseSet).to.deep.equal({ reps: 12, weight: "20lb", timer: 180 });
      const { setId: _benchId, ...benchSet } = bench.sets[1];
      expect(benchSet).to.deep.equal({
        reps: 5,
        isAmrap: true,
        weight: "100lb",
        rpe: 8,
        logRpe: true,
        timer: 180,
        plates: [
          { weight: "25lb", num: 2 },
          { weight: "2.5lb", num: 2 },
        ],
      });
    });

    it("says how to load a weight that the plates can't reach", async () => {
      const { id } = await call("create_program", { name: "Odd", text: "# Week 1\n## Day 1\nBench Press / 1x5 100lb" });
      const { workout } = await call("start_workout", { programId: id });
      const setId = workout.entries[0].sets[0].setId;
      const { workout: logged } = await call("log_sets", { sets: [{ setId, completed: { weight: "101lb" } }] });
      expect(logged.entries[0].sets[0].loading).to.include({ total: "100lb", exact: false });
    });

    it("saves nothing when one set misses a value the program asks for", async () => {
      const { workout } = await call("start_workout", { programId });
      const [first, second] = workout.entries[0].sets;
      const error = await errorOf("log_sets", {
        sets: [
          { setId: first.setId, completed: {} },
          { setId: second.setId, completed: {} },
        ],
      });
      expect(error).to.include("completed.reps, completed.rpe");
      expect(error).to.include(second.setId);
      expect((await call("get_current_workout")).workout.completedSets).to.equal(0);
    });

    it("refuses values it would otherwise drop or store wrong", async () => {
      const { workout } = await call("start_workout", { programId });
      const setId = workout.entries[0].sets[0].setId;
      const errorFor = (completed: unknown): Promise<string> => errorOf("log_sets", { sets: [{ setId, completed }] });
      expect(await errorFor({ weigth: "90lb" })).to.include("weigth");
      expect(await errorFor({ rpe: 8.2 })).to.include("steps of 0.5");
      expect(await errorFor({ rir: 11 })).to.include("0 to 10");
      expect(await errorFor({ reps: -3 })).to.include("reps");
      expect(await errorFor({ reps: 2.5 })).to.include("reps");
      expect(await errorFor({ rir: 2, rpe: 8 })).to.include("not both");
      expect(await errorOf("log_sets", { sets: [{ setId }] })).to.include("completed");
      expect(await errorOf("log_sets", {})).to.include("Expected [{");
      expect((await call("get_current_workout")).workout.completedSets).to.equal(0);
    });

    it("accepts sets as a JSON string and numbers as strings", async () => {
      const { workout } = await call("start_workout", { programId, week: "1", dayInWeek: "1" });
      const setId = workout.entries[0].sets[0].setId;
      const { workout: logged } = await call("log_sets", {
        sets: JSON.stringify([{ setId, completed: { reps: "4", weight: "95lb", rir: "0", rpe: null } }]),
      });
      expect(logged.entries[0].sets[0].completed).to.deep.equal({ reps: 4, weight: "95lb", rpe: 10 });
      expect((await call("finish_workout", { startTime: String(workout.startTime) })).workout.dayName).to.equal("Push");
    });

    it("undoes a set and adds an extra one only once", async () => {
      const { workout } = await call("start_workout", { programId });
      const { entryId, sets } = workout.entries[1];
      await call("log_sets", { sets: [{ setId: sets[0].setId, completed: {} }] });
      const { workout: undone } = await call("log_sets", { sets: [{ setId: sets[0].setId, completed: null }] });
      expect(undone.completedSets).to.equal(0);
      expect(undone.entries[0].sets[0]).to.not.have.property("completed");

      const extra = { setId: "kdmwpa", entryId, append: true, completed: { reps: 15 } };
      await call("log_sets", { sets: [extra] });
      const { workout: repeated } = await call("log_sets", { sets: [extra] });
      expect(repeated.entries[0].sets.length).to.equal(3);
      expect(repeated.entries[0].sets[2].completed).to.deep.equal({ reps: 15, weight: "20lb" });
    });

    it("records a workout done earlier at the time it was done", async () => {
      const startTime = "1970-01-01T00:05:00Z";
      const { workout } = await call("start_workout", { programId, startTime });
      expect(workout.startTime).to.equal(300000);
      const endTime = "1970-01-01T00:10:00Z";
      expect(await errorOf("finish_workout", { startTime: 300000, endTime: "1970-01-01T00:04:00Z" })).to.include(
        "before the workout started"
      );
      const finished = await call("finish_workout", { startTime: 300000, endTime });
      expect(finished.workout.endTime).to.equal(600000);
      expect((await call("get_history")).records[0].text).to.include("duration: 300s");
    });

    it("gives a workout logged afterwards its own duration, and keeps the pauses of one that is ended earlier", async () => {
      const start = "1970-01-01T00:05:00Z";
      const { workout } = await call("start_workout", { programId, startTime: start });
      await call("log_sets", { sets: [{ setId: workout.entries[1].sets[0].setId, completed: {} }] });
      await call("finish_workout", { startTime: 300000, endTime: "1970-01-01T00:15:00Z" });
      expect((await call("get_history")).records[0].text).to.include("duration: 600s");

      await call("start_workout", { programId, startTime: "1970-01-01T00:06:00Z" });
      await updateLiveWorkout((progress) => ({
        ...progress,
        intervals: [
          [370000, 420000],
          [480000, undefined],
        ],
      }));
      await call("finish_workout", { startTime: 360000, endTime: "1970-01-01T00:09:00Z" });
      expect((await call("get_history", { limit: "1" })).records[0].text).to.include("duration: 120s");
    });

    it("refuses start times that are too old, in the future or without a time offset", async () => {
      const now = Date.UTC(2026, 2, 1, 18);
      sandbox.restore();
      sandbox.stub(Date, "now").returns(now);
      const freeUser = { id: userId, key: "test-sub-key", isClaimed: true, expires: now + 1 };
      await di.dynamo.put({ tableName: freeUsersTableNames.prod.freeUsers, item: freeUser });
      token = await createOauthToken();
      const errorFor = (startTime: string): Promise<string> => errorOf("start_workout", { programId, startTime });
      expect(await errorFor("2025-02-20T18:00:00Z")).to.include("in the last year");
      expect(await errorFor("2026-03-01T18:30:00Z")).to.include("not in the future");
      expect(await errorFor("2026-03-01T09:30:00")).to.include("time offset");
      expect(await errorFor("yesterday")).to.include("ISO 8601");
      const { workout } = await call("start_workout", { programId, startTime: "2026-03-01T09:30:00-08:00" });
      expect(workout.startTime).to.equal(Date.UTC(2026, 2, 1, 17, 30));
    });

    it("refuses an argument it doesn't know, so that a wrong day is not started", async () => {
      expect(await errorOf("start_workout", { programId, day: 2 })).to.include("'day'");
      expect((await call("get_current_workout")).workout).to.equal(null);
    });

    it("asks for both sides of a unilateral set", async () => {
      const split = "# Week 1\n## Day 1\nBulgarian Split Squat / 2x10 50lb";
      const { id } = await call("create_program", { name: "Split", text: split });
      const { workout } = await call("start_workout", { programId: id });
      const { setId } = workout.entries[0].sets[0];
      expect(await errorOf("log_sets", { sets: [{ setId, completed: { reps: 8 } }] })).to.include("completed.repsLeft");
      const { workout: logged } = await call("log_sets", { sets: [{ setId, completed: { reps: 8, repsLeft: 7 } }] });
      expect(logged.entries[0].sets[0].completed).to.include({ reps: 8, repsLeft: 7 });
    });

    it("ignores a prompt that is open on the phone", async () => {
      const { workout } = await call("start_workout", { programId });
      const [first, second] = workout.entries[0].sets;
      await updateLiveWorkout((progress) => ({
        ...progress,
        amrapModal: { entryIndex: 0, setIndex: 1, isAmrap: true, logRpe: true, askWeight: false },
      }));
      const { workout: logged } = await call("log_sets", { sets: [{ setId: first.setId, completed: { reps: 4 } }] });
      expect(logged.entries[0].sets.map((s: any) => s.completed?.reps)).to.deep.equal([4, undefined]);
      const { workout: both } = await call("log_sets", {
        sets: [{ setId: second.setId, completed: { reps: 7, rpe: 9 } }],
      });
      expect(both.completedSets).to.equal(2);
    });

    it("doesn't call an old workout finished while another one is in progress", async () => {
      const { workout: old } = await call("start_workout", { programId });
      await call("finish_workout", { startTime: old.startTime });
      const { workout } = await call("start_workout", { programId });
      expect(await errorOf("finish_workout", { startTime: old.startTime })).to.include(
        `startTime ${workout.startTime}`
      );
    });

    const namesOf = (workout: any): string[] => workout.entries.map((e: any) => e.name);

    it("swaps an exercise for today and leaves the program alone", async () => {
      const { workout } = await call("start_workout", { programId });
      const { entryId, sets } = workout.entries[0];
      const swap = { entryId, exercise: "Bench Press, Dumbbell" };
      const { workout: swapped } = await call("update_workout_exercise", swap);
      expect(swapped.entries[0]).to.include({ entryId, exerciseId: "benchPress_dumbbell", equipment: "dumbbell" });
      expect(swapped.entries[0].sets.map((s: any) => s.reps)).to.deep.equal([5, 5]);
      expect((await call("update_workout_exercise", swap)).workout).to.deep.equal(swapped);

      await call("log_sets", { sets: [{ setId: sets[0].setId, completed: { weight: "40lb" } }] });
      await call("finish_workout", { startTime: workout.startTime });
      const program = await call("get_program", { id: programId });
      expect(program.text).to.include("Bench Press / 1x5, 1x5+ @8+ / 100lb");
      const [record] = (await call("get_history")).records;
      expect(record.text).to.include("Bench Press, Dumbbell / 1x5 40lb");
    });

    it("brings back the program sets and progression when an exercise is swapped back", async () => {
      const { workout } = await call("start_workout", { programId });
      const { entryId } = workout.entries[0];
      await call("update_workout_exercise", { entryId, exercise: "Push Up" });
      const { workout: back } = await call("update_workout_exercise", { entryId, exercise: "Bench Press" });
      const withoutIds = (sets: any[]): any[] => sets.map(({ setId: _setId, ...set }) => set);
      expect(withoutIds(back.entries[0].sets)).to.deep.equal(withoutIds(workout.entries[0].sets));

      const [first, second] = back.entries[0].sets;
      await call("log_sets", {
        sets: [
          { setId: first.setId, completed: {} },
          { setId: second.setId, completed: { reps: 5, rpe: 8 } },
        ],
      });
      await call("finish_workout", { startTime: workout.startTime });
      expect((await call("get_program", { id: programId })).text).to.include("105lb");
    });

    it("refuses to swap or remove an exercise with completed sets", async () => {
      const { workout } = await call("start_workout", { programId });
      const { entryId, sets } = workout.entries[0];
      const { setId } = sets[0];
      await call("log_sets", { sets: [{ setId, completed: {} }] });
      const swap = { entryId, exercise: "Push Up" };
      expect(await errorOf("update_workout_exercise", swap)).to.include("Bench Press has 1 completed set, and a swap");
      expect(await errorOf("remove_workout_exercise", { entryId })).to.include("would delete them");
      expect((await call("update_workout_exercise", { entryId, position: 2 })).workout.completedSets).to.equal(1);

      await call("log_sets", { sets: [{ setId, completed: null }] });
      const { workout: removed } = await call("remove_workout_exercise", { entryId });
      expect(namesOf(removed)).to.deep.equal(["Lateral Raise"]);
      expect(await errorOf("remove_workout_exercise", { entryId })).to.include("No entry");
    });

    it("adds an exercise once, with the sets it was given", async () => {
      await call("start_workout", { programId });
      const add = {
        exercise: "Bicep Curl, Dumbbell",
        entryId: "qwertyui",
        sets: [{ reps: 10, weight: "25lb" }, { reps: "8" }],
        position: 1,
      };
      const { workout: added } = await call("add_workout_exercise", add);
      expect(namesOf(added)).to.deep.equal(["Bicep Curl", "Bench Press", "Lateral Raise"]);
      expect(added.entries[0].sets.map((s: any) => [s.reps, s.weight])).to.deep.equal([
        [10, "25lb"],
        [8, "25lb"],
      ]);
      expect((await call("add_workout_exercise", add)).workout).to.deep.equal(added);

      const { workout: moved } = await call("update_workout_exercise", { entryId: "qwertyui", position: 3 });
      expect(namesOf(moved)).to.deep.equal(["Bench Press", "Lateral Raise", "Bicep Curl"]);
    });

    it("starts an added exercise from the sets of last time", async () => {
      const { workout: first } = await call("start_workout", { programId });
      const sets = [{ reps: 10, weight: "25lb" }];
      const { workout } = await call("add_workout_exercise", { exercise: "Hammer Curl", entryId: "abcdefgh", sets });
      const { setId } = workout.entries[2].sets[0];
      await call("log_sets", { sets: [{ setId, completed: { weight: "30lb" } }] });
      await call("finish_workout", { startTime: first.startTime });

      await call("start_workout", { programId });
      const { workout: second } = await call("add_workout_exercise", { exercise: "Hammer Curl", entryId: "hgfedcba" });
      const { setId: _setId, ...set } = second.entries[1].sets[0];
      expect(set).to.include({ reps: 10, weight: "25lb" });
      expect(set).to.not.have.property("completed");
    });

    it("doesn't copy the AMRAP and RPE rules of last time to the sets it was given", async () => {
      const curls = "# Week 1\n## Day 1\nHammer Curl / 1x8-12+ 20lb @8+ / warmup: none";
      const { id } = await call("create_program", { name: "Curls", text: curls });
      const { workout: old } = await call("start_workout", { programId: id });
      const isUnilateral = old.entries[0].sets[0].isUnilateral;
      const done = { reps: 12, ...(isUnilateral ? { repsLeft: 12 } : {}), rpe: 8 };
      await call("log_sets", { sets: [{ setId: old.entries[0].sets[0].setId, completed: done }] });
      await call("finish_workout", { startTime: old.startTime });

      await call("start_workout", { programId });
      const sets = [{ reps: 10, weight: "25lb" }, { weight: "30lb" }];
      const { workout } = await call("add_workout_exercise", { exercise: "Hammer Curl", entryId: "abcdefgh", sets });
      const added = workout.entries[2].sets;
      expect(added.map((s: any) => [s.reps, s.weight])).to.deep.equal([
        [10, "25lb"],
        [10, "30lb"],
      ]);
      expect(added[0]).to.not.have.any.keys("isAmrap", "minReps", "rpe", "logRpe");
      const { workout: logged } = await call("log_sets", { sets: [{ setId: added[0].setId, completed: {} }] });
      expect(logged.entries[0].sets[0].completed).to.include({ reps: 10, weight: "25lb" });
    });

    it("finds an exercise by its name, its key or its custom name, with the default equipment", async () => {
      await call("create_custom_exercise", { name: "Sled Push" });
      await call("start_workout", { programId });
      const keyFor = async (exercise: string, entryId: string): Promise<string> => {
        const { workout } = await call("add_workout_exercise", { exercise, entryId, position: 1 });
        return workout.entries[0].exerciseId;
      };
      expect(await keyFor(" Bench Press ", "aaaaaaaa")).to.equal("benchPress_barbell");
      expect(await keyFor("benchPress", "bbbbbbbb")).to.equal("benchPress_barbell");
      expect(await keyFor("benchPress_dumbbell", "cccccccc")).to.equal("benchPress_dumbbell");
      const { exercises } = await call("list_custom_exercises");
      expect(await keyFor("sled push", "dddddddd")).to.equal(exercises[0].id);
      await call("delete_custom_exercise", { id: exercises[0].id });
      expect(await errorOf("add_workout_exercise", { exercise: "Sled Push", entryId: "eeeeeeee" })).to.include(
        "is deleted"
      );
    });

    it("explains a wrong exercise, id or position", async () => {
      expect(await errorOf("add_workout_exercise", { exercise: "Squat", entryId: "qwertyui" })).to.include(
        "no workout"
      );
      const { workout } = await call("start_workout", { programId });
      const { entryId } = workout.entries[0];
      const errorFor = (args: Record<string, unknown>): Promise<string> => errorOf("add_workout_exercise", args);
      expect(await errorFor({ entryId: "qwertyui" })).to.include("list_exercises");
      expect(await errorFor({ exercise: "Moon Press", entryId: "qwertyui" })).to.include(
        "No exercise is named 'Moon Press'"
      );
      expect(await errorFor({ exercise: "Squat" })).to.include("entryId");
      expect(await errorFor({ exercise: "Squat", entryId: "new-one" })).to.include("8 lowercase letters");
      expect(await errorFor({ exercise: "Squat", entryId: "qwertyui", position: 0 })).to.include("whole number");
      expect(await errorFor({ exercise: "Squat", entryId: "qwertyui", position: 1.5 })).to.include("'position'");
      await call("add_workout_exercise", { exercise: "Squat", entryId: "qwertyui" });
      expect(await errorFor({ exercise: "Hammer Curl", entryId: "qwertyui" })).to.include("already Squat");
      await call("remove_workout_exercise", { entryId: "qwertyui" });
      expect(await errorOf("update_workout_exercise", { entryId })).to.include("'exercise'");
      expect(await errorOf("update_workout_exercise", { entryId: "zzz", position: 1 })).to.include("No entry");
      expect(namesOf((await call("get_current_workout")).workout)).to.deep.equal(["Bench Press", "Lateral Raise"]);
    });

    it("discards only the workout it was asked to discard", async () => {
      const { workout } = await call("start_workout", { programId });
      expect(await errorOf("discard_workout")).to.include("startTime");
      expect(await errorOf("discard_workout", { startTime: 5 })).to.include("not the one");
      await call("discard_workout", { startTime: workout.startTime });
      expect((await call("get_history")).records.length).to.equal(0);
      expect(await errorOf("log_sets", { sets: [{ setId: "qwertz", completed: {} }] })).to.include("no workout");
    });
  });

  describe("friends", () => {
    async function callTool(token: string, name: string, args?: Record<string, unknown>): Promise<any> {
      return parseBody(await handler(buildMcpEvent(toolCall(name, args), authHeaders(token)), ctx)).result;
    }

    beforeEach(async () => {
      const storage = Storage_getDefault();
      storage.settings.nickname = "Sam";
      await di.dynamo.put({
        tableName: userTableNames.prod.users,
        item: { id: "sam", email: "sam@example.com", createdAt: 1, storage },
      });
      await new FollowDao(di).put({
        followerId: userId,
        followeeId: "sam",
        status: "approved",
        requestId: "req-sam",
        permissions: { notes: false, programs: false },
        createdAt: 1,
      });
      const record = FriendsFixtures_record(1000, "2026-11-01T10:00:00.000Z", { notes: "private" });
      await di.dynamo.put({ tableName: userTableNames.prod.historyRecords, item: { ...record, userId: "sam" } });
    });

    it("marks the friend tools read-only", async () => {
      const token = await createOauthToken();
      const tools = parseBody(await handler(buildMcpEvent(jsonRpc("tools/list"), authHeaders(token)), ctx)).result
        .tools;
      for (const name of ["list_friends", "get_friend_history", "get_friend_history_record"]) {
        const tool = tools.find((t: any) => t.name === name);
        expect(tool.annotations.readOnlyHint).to.equal(true);
      }
    });

    it("lists friends and reads their history through OAuth and API keys", async () => {
      for (const token of [await createOauthToken(), await createApiKey()]) {
        const friends = JSON.parse((await callTool(token, "list_friends")).content[0].text).friends;
        expect(friends).to.eql([{ userId: "sam", nickname: "Sam", canSeeNotes: false, canEditPrograms: false }]);
        const history = await callTool(token, "get_friend_history", { userId: "sam" });
        expect(history.isError).to.be.undefined;
        const page = JSON.parse(history.content[0].text);
        expect(page.ownerId).to.equal("sam");
        expect(page.records[0].text).to.not.contain("private");
        const record = JSON.parse(
          (await callTool(token, "get_friend_history_record", { userId: "sam", id: "1000" })).content[0].text
        );
        expect(record).to.include({ ownerId: "sam", id: 1000 });
      }
    });

    it("refuses a user the caller does not follow", async () => {
      const token = await createOauthToken();
      const result = await callTool(token, "get_friend_history", { userId: "someone" });
      expect(result.isError).to.equal(true);
    });

    async function shareProgram(permissions: { programs: boolean }): Promise<void> {
      await new FollowDao(di).put({
        followerId: userId,
        followeeId: "sam",
        status: "approved",
        requestId: "req-sam",
        permissions: { notes: false, ...permissions },
        createdAt: 1,
      });
      await new UserDao(di).saveProgram("sam", {
        ...Program_create("Sam's 5x5", "p1"),
        clonedAt: 1000,
        planner: { vtype: "planner", name: "Sam's 5x5", weeks: PlannerProgram_evaluateText(samProgram) },
      });
    }

    const samProgram = "# Week 1\n## Day 1\nSquat / 5x5 / 100lb\n";

    it("reads a friend's program and edits it with the base from the read", async () => {
      await shareProgram({ programs: true });
      const token = await createOauthToken();
      const list = JSON.parse((await callTool(token, "list_friend_programs", { userId: "sam" })).content[0].text);
      expect(list.programs.map((p: any) => p.id)).to.eql(["p1"]);
      const read = JSON.parse(
        (await callTool(token, "get_friend_program", { userId: "sam", id: "p1" })).content[0].text
      );
      expect(read).to.include({ ownerId: "sam", id: "p1" });
      expect(read.text).to.contain("Squat / 5x5 / 100lb");

      const text = read.text.replace("100lb", "90lb");
      const update = await callTool(token, "update_friend_program", { userId: "sam", id: "p1", text, base: read.base });
      expect(update.isError).to.be.undefined;
      const stale = await callTool(token, "update_friend_program", { userId: "sam", id: "p1", text, base: read.base });
      expect(stale.isError).to.equal(true);
      expect(stale.content[0].text).to.contain("changed since you opened it");
      expect(stale.content[0].text).to.contain("get_friend_program");
    });

    it("refuses reading and updating without the programs permission, and updating without a base", async () => {
      await shareProgram({ programs: false });
      const token = await createOauthToken();
      expect((await callTool(token, "get_friend_program", { userId: "sam", id: "p1" })).isError).to.equal(true);
      const denied = await callTool(token, "update_friend_program", {
        userId: "sam",
        id: "p1",
        text: samProgram,
        base: "any",
      });
      expect(denied.isError).to.equal(true);
      await shareProgram({ programs: true });
      const noBase = await callTool(token, "update_friend_program", { userId: "sam", id: "p1", text: samProgram });
      expect(noBase.isError).to.equal(true);
    });
  });

  describe("playground", () => {
    let token: string;

    beforeEach(async () => {
      token = await createOauthToken();
    });

    it("runs playground with valid program", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const result = await handler(buildMcpEvent(toolCall("run_playground", { programText }), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
      const data = JSON.parse(body.result.content[0].text);
      expect(data.stats).to.not.be.undefined;
    });

    it("runs playground with commands", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const commands = JSON.stringify(["complete_set(1, 1)", "complete_set(1, 2)", "complete_set(1, 3)"]);
      const result = await handler(
        buildMcpEvent(toolCall("run_playground", { programText, commands }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      expect(parseBody(result).result.isError).to.be.undefined;
    });

    it("runs playground with finish_workout", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const commands = JSON.stringify([
        "complete_set(1, 1)",
        "complete_set(1, 2)",
        "complete_set(1, 3)",
        "finish_workout()",
      ]);
      const result = await handler(
        buildMcpEvent(toolCall("run_playground", { programText, commands }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
      const data = JSON.parse(body.result.content[0].text);
      expect(data.updatedProgramText).to.include("Squat");
    });

    it("completes a set with no weight and progresses it (auto-answers the ask-weight modal)", async () => {
      // A bodyweight set has no weight, so completing it opens the ask-weight modal in the app. The playground
      // must auto-answer it, otherwise the set never finalizes and progression can't fire.
      const programText = "# Week 1\n## Day 1\nPull Up / 3x5 / progress: lp(1lb)";
      const commands = JSON.stringify([
        "complete_set(1, 1)",
        "complete_set(1, 2)",
        "complete_set(1, 3)",
        "finish_workout()",
      ]);
      const result = await handler(
        buildMcpEvent(toolCall("run_playground", { programText, commands }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const data = JSON.parse(parseBody(result).result.content[0].text);
      // The completed exercise shows up in the serialized workout (empty before the fix).
      expect(data.workout).to.include("Pull Up");
      // lp(1lb) fired, bumping the weight from empty to 1lb.
      expect(data.updatedProgramText).to.include("Pull Up / 3x5 / 1lb");
    });

    it("completes an AMRAP set and progresses it (auto-answers the AMRAP modal)", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 2x5 100lb, 1x5+ 100lb / progress: lp(5lb)";
      const commands = JSON.stringify([
        "complete_set(1, 1)",
        "complete_set(1, 2)",
        "complete_set(1, 3)",
        "finish_workout()",
      ]);
      const result = await handler(
        buildMcpEvent(toolCall("run_playground", { programText, commands }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const data = JSON.parse(parseBody(result).result.content[0].text);
      expect(data.workout).to.include("Squat");
      expect(data.updatedProgramText).to.include("105lb");
    });

    it("completes a timed (isometric hold) set and records the held time so progression fires", async () => {
      // Completing a timed set opens the set-timer clock in the app and finishes on a second "Stop & Record"
      // signal. The playground must fire that second signal itself, recording the programmed hold duration -
      // otherwise the set stays uncompleted and the hold progression never runs.
      // The progression graduates once the held time reaches the programmed target (completedSetTime >= setTime),
      // which is the realistic hold pattern used by the Recommended Routine.
      const programText =
        "# Week 1\n## Day 1\nPlank / 3x1 0lb 20s|60s / progress: custom(hold: 0) {~\n  if (completedSetTime >= setTime) {\n    state.hold += 5\n  }\n~}";
      const commands = JSON.stringify([
        "complete_set(1, 1)",
        "complete_set(1, 2)",
        "complete_set(1, 3)",
        "finish_workout()",
      ]);
      const result = await handler(
        buildMcpEvent(toolCall("run_playground", { programText, commands }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const data = JSON.parse(parseBody(result).result.content[0].text);
      expect(data.workout).to.include("Plank");
      // Held the full 20s target, so completedSetTime >= setTime fired and bumped hold from 0 to 5.
      expect(data.updatedProgramText).to.include("hold: 5");
    });

    it("change_set_time overrides only the recorded held time, not the target, so short holds fail progression", async () => {
      const programText =
        "# Week 1\n## Day 1\nPlank / 3x1 0lb 20s|60s / progress: custom(hold: 0) {~\n  if (completedSetTime >= setTime) {\n    state.hold += 5\n  }\n~}";
      const commands = JSON.stringify([
        "complete_set(1, 1)",
        "complete_set(1, 2)",
        "complete_set(1, 3)",
        "change_set_time(1, 1, 10)",
        "change_set_time(1, 2, 10)",
        "change_set_time(1, 3, 10)",
        "finish_workout()",
      ]);
      const result = await handler(
        buildMcpEvent(toolCall("run_playground", { programText, commands }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const data = JSON.parse(parseBody(result).result.content[0].text);
      // change_set_time lowered completedSetTime to 10 but left the 20s target intact, so
      // completedSetTime (10) >= setTime (20) is false and the progression does not fire.
      expect(data.updatedProgramText).to.include("hold: 0");
    });

    it("returns error for invalid playground program", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("run_playground", { programText: "invalid" }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("Hint");
    });

    it("returns tool error when programText is missing (e.g. passed as 'program')", async () => {
      const program = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const result = await handler(buildMcpEvent(toolCall("run_playground", { program }), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("programText");
    });

    it("returns tool error instead of 500 for non-JSON commands", async () => {
      const result = await handler(
        buildMcpEvent(
          toolCall("run_playground", {
            programText: "Squat / 3x5 100lb / progress: lp(5lb)",
            commands: "complete_all_sets(); finish_workout();",
          }),
          authHeaders(token)
        ),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("JSON array of command strings");
    });

    it("accepts commands as a native array", async () => {
      const programText = "# Week 1\n## Day 1\nSquat / 3x5 / 135lb / progress: lp(5lb)";
      const result = await handler(
        buildMcpEvent(
          toolCall("run_playground", { programText, commands: ["complete_set(1, 1)", "finish_workout()"] }),
          authHeaders(token)
        ),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      expect(parseBody(result).result.isError).to.be.undefined;
    });
  });

  describe("custom exercises", () => {
    let token: string;

    beforeEach(async () => {
      token = await createOauthToken();
    });

    it("lists empty custom exercises", async () => {
      const result = await handler(buildMcpEvent(toolCall("list_custom_exercises"), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
      const data = JSON.parse(body.result.content[0].text);
      expect(data.exercises).to.deep.equal([]);
      expect(data.hasMore).to.equal(false);
    });

    it("creates a custom exercise with name only", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "Zercher Carry" }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.be.undefined;
      const data = JSON.parse(body.result.content[0].text);
      expect(data.id).to.be.a("string");
      expect(data.name).to.equal("Zercher Carry");
      expect(data.targetMuscles).to.deep.equal([]);
      expect(data.types).to.deep.equal([]);
    });

    it("creates a custom exercise with muscles and types", async () => {
      const result = await handler(
        buildMcpEvent(
          toolCall("create_custom_exercise", {
            name: "Sled Push",
            targetMuscles: JSON.stringify(["Quadriceps", "Gluteus Maximus"]),
            synergistMuscles: JSON.stringify(["Hamstrings", "Gastrocnemius"]),
            types: JSON.stringify(["push", "legs"]),
          }),
          authHeaders(token)
        ),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const data = JSON.parse(parseBody(result).result.content[0].text);
      expect(data.name).to.equal("Sled Push");
      expect(data.targetMuscles).to.deep.equal(["Quadriceps", "Gluteus Maximus"]);
      expect(data.synergistMuscles).to.deep.equal(["Hamstrings", "Gastrocnemius"]);
      expect(data.types).to.deep.equal(["push", "legs"]);
    });

    it("rejects empty name", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "  " }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("Name cannot be empty");
    });

    it("rejects names with Liftoscript syntax characters", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "Press (Machine)" }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("Name cannot contain special characters");
    });

    it("rejects valid JSON of the wrong shape for targetMuscles", async () => {
      const result = await handler(
        buildMcpEvent(
          toolCall("create_custom_exercise", { name: "Sled Push", targetMuscles: "{}" }),
          authHeaders(token)
        ),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("targetMuscles must be a JSON array of muscle names");
    });

    it("rejects invalid muscle names", async () => {
      const result = await handler(
        buildMcpEvent(
          toolCall("create_custom_exercise", {
            name: "Sled Push",
            targetMuscles: JSON.stringify(["Quadriceps", "NotARealMuscle"]),
          }),
          authHeaders(token)
        ),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("Invalid muscle");
    });

    it("rejects invalid exercise types", async () => {
      const result = await handler(
        buildMcpEvent(
          toolCall("create_custom_exercise", {
            name: "Sled Push",
            types: JSON.stringify(["push", "flying"]),
          }),
          authHeaders(token)
        ),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("Invalid exercise type");
    });

    it("rejects invalid muscles on update", async () => {
      const createResult = await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "Sled Push" }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const result = await handler(
        buildMcpEvent(
          toolCall("update_custom_exercise", {
            id: createData.id,
            synergistMuscles: JSON.stringify(["FakeMuscle"]),
          }),
          authHeaders(token)
        ),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("Invalid muscle");
    });

    it("creates and gets a custom exercise", async () => {
      const createResult = await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "Sled Push" }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const getResult = await handler(
        buildMcpEvent(toolCall("get_custom_exercise", { id: createData.id }), authHeaders(token)),
        ctx
      );
      expect(getResult.statusCode).to.equal(200);
      const getData = JSON.parse(parseBody(getResult).result.content[0].text);
      expect(getData.name).to.equal("Sled Push");
      expect(getData.id).to.equal(createData.id);
    });

    it("returns error for nonexistent custom exercise", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("get_custom_exercise", { id: "nonexistent" }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("not found");
    });

    it("lists created custom exercises", async () => {
      await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "Banana Curl" }), authHeaders(token)),
        ctx
      );
      await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "Axle Deadlift" }), authHeaders(token)),
        ctx
      );

      const result = await handler(buildMcpEvent(toolCall("list_custom_exercises"), authHeaders(token)), ctx);
      const data = JSON.parse(parseBody(result).result.content[0].text);
      expect(data.exercises).to.have.lengthOf(2);
      expect(data.exercises[0].name).to.equal("Axle Deadlift");
      expect(data.exercises[1].name).to.equal("Banana Curl");
    });

    it("paginates custom exercises", async () => {
      await handler(buildMcpEvent(toolCall("create_custom_exercise", { name: "Exercise A" }), authHeaders(token)), ctx);
      await handler(buildMcpEvent(toolCall("create_custom_exercise", { name: "Exercise B" }), authHeaders(token)), ctx);
      await handler(buildMcpEvent(toolCall("create_custom_exercise", { name: "Exercise C" }), authHeaders(token)), ctx);

      const page1 = await handler(
        buildMcpEvent(toolCall("list_custom_exercises", { limit: "2" }), authHeaders(token)),
        ctx
      );
      const page1Data = JSON.parse(parseBody(page1).result.content[0].text);
      expect(page1Data.exercises).to.have.lengthOf(2);
      expect(page1Data.hasMore).to.equal(true);
      expect(page1Data.nextCursor).to.be.a("string");

      const page2 = await handler(
        buildMcpEvent(
          toolCall("list_custom_exercises", { limit: "2", cursor: page1Data.nextCursor }),
          authHeaders(token)
        ),
        ctx
      );
      const page2Data = JSON.parse(parseBody(page2).result.content[0].text);
      expect(page2Data.exercises).to.have.lengthOf(1);
      expect(page2Data.hasMore).to.equal(false);
    });

    it("updates a custom exercise name", async () => {
      const createResult = await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "Old Name" }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const updateResult = await handler(
        buildMcpEvent(toolCall("update_custom_exercise", { id: createData.id, name: "New Name" }), authHeaders(token)),
        ctx
      );
      expect(updateResult.statusCode).to.equal(200);
      const updateData = JSON.parse(parseBody(updateResult).result.content[0].text);
      expect(updateData.name).to.equal("New Name");
      expect(updateData.id).to.equal(createData.id);
    });

    it("updates custom exercise muscles", async () => {
      const createResult = await handler(
        buildMcpEvent(
          toolCall("create_custom_exercise", {
            name: "Sled Push",
            targetMuscles: JSON.stringify(["Quadriceps"]),
          }),
          authHeaders(token)
        ),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const updateResult = await handler(
        buildMcpEvent(
          toolCall("update_custom_exercise", {
            id: createData.id,
            targetMuscles: JSON.stringify(["Quadriceps", "Gluteus Maximus"]),
            synergistMuscles: JSON.stringify(["Hamstrings"]),
          }),
          authHeaders(token)
        ),
        ctx
      );
      const updateData = JSON.parse(parseBody(updateResult).result.content[0].text);
      expect(updateData.name).to.equal("Sled Push");
      expect(updateData.targetMuscles).to.deep.equal(["Quadriceps", "Gluteus Maximus"]);
      expect(updateData.synergistMuscles).to.deep.equal(["Hamstrings"]);
    });

    it("preserves unchanged fields on update", async () => {
      const createResult = await handler(
        buildMcpEvent(
          toolCall("create_custom_exercise", {
            name: "Sled Push",
            targetMuscles: JSON.stringify(["Quadriceps"]),
            types: JSON.stringify(["push", "legs"]),
          }),
          authHeaders(token)
        ),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const updateResult = await handler(
        buildMcpEvent(
          toolCall("update_custom_exercise", { id: createData.id, name: "Sled Drive" }),
          authHeaders(token)
        ),
        ctx
      );
      const updateData = JSON.parse(parseBody(updateResult).result.content[0].text);
      expect(updateData.name).to.equal("Sled Drive");
      expect(updateData.targetMuscles).to.deep.equal(["Quadriceps"]);
      expect(updateData.types).to.deep.equal(["push", "legs"]);
    });

    it("returns error when updating nonexistent exercise", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("update_custom_exercise", { id: "nonexistent", name: "Foo" }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("not found");
    });

    it("deletes a custom exercise", async () => {
      const createResult = await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "Sled Push" }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      const deleteResult = await handler(
        buildMcpEvent(toolCall("delete_custom_exercise", { id: createData.id }), authHeaders(token)),
        ctx
      );
      expect(deleteResult.statusCode).to.equal(200);
      expect(parseBody(deleteResult).result.isError).to.be.undefined;

      const getResult = await handler(
        buildMcpEvent(toolCall("get_custom_exercise", { id: createData.id }), authHeaders(token)),
        ctx
      );
      expect(parseBody(getResult).result.isError).to.equal(true);
    });

    it("deleted exercises don't appear in list", async () => {
      const createResult = await handler(
        buildMcpEvent(toolCall("create_custom_exercise", { name: "Sled Push" }), authHeaders(token)),
        ctx
      );
      const createData = JSON.parse(parseBody(createResult).result.content[0].text);

      await handler(buildMcpEvent(toolCall("delete_custom_exercise", { id: createData.id }), authHeaders(token)), ctx);

      const listResult = await handler(buildMcpEvent(toolCall("list_custom_exercises"), authHeaders(token)), ctx);
      const listData = JSON.parse(parseBody(listResult).result.content[0].text);
      expect(listData.exercises).to.deep.equal([]);
    });

    it("returns error when deleting nonexistent exercise", async () => {
      const result = await handler(
        buildMcpEvent(toolCall("delete_custom_exercise", { id: "nonexistent" }), authHeaders(token)),
        ctx
      );
      expect(result.statusCode).to.equal(200);
      const body = parseBody(result);
      expect(body.result.isError).to.equal(true);
      expect(body.result.content[0].text).to.include("not found");
    });
  });

  describe("gyms and equipment", () => {
    let token: string;

    beforeEach(async () => {
      token = await createOauthToken();
    });

    async function callTool(name: string, args?: Record<string, unknown>): Promise<any> {
      const result = await handler(buildMcpEvent(toolCall(name, args), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      return parseBody(result).result;
    }

    function toolData(res: any): any {
      expect(res.isError, res.content?.[0]?.text).to.be.undefined;
      return JSON.parse(res.content[0].text);
    }

    async function firstGymId(): Promise<string> {
      const data = toolData(await callTool("list_gyms"));
      return data.gyms[0].id;
    }

    it("exposes every writable equipment field in the update and create tool schemas", () => {
      for (const toolName of ["update_equipment", "create_custom_equipment"]) {
        const tool = mcpTools.find((t) => t.name === toolName)!;
        const props = Object.keys(tool.inputSchema.properties);
        for (const field of EQUIPMENT_WRITABLE_FIELDS) {
          expect(props, `${toolName} is missing the '${field}' field`).to.include(field);
        }
      }
    });

    it("lists the default gym", async () => {
      const data = toolData(await callTool("list_gyms"));
      expect(data.gyms).to.have.lengthOf(1);
      expect(data.gyms[0].id).to.be.a("string");
      expect(data.gyms[0].equipmentCount).to.be.greaterThan(0);
    });

    it("lists built-in equipment for a gym", async () => {
      const gymId = await firstGymId();
      const data = toolData(await callTool("list_equipment", { gymId }));
      const ids = data.equipment.map((e: any) => e.id);
      expect(ids).to.include("barbell");
      expect(ids).to.include("dumbbell");
    });

    it("returns 404 for unknown gym", async () => {
      const res = await callTool("list_equipment", { gymId: "nope" });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("Gym not found");
    });

    it("updates barbell plates and bar, returns parsed weights", async () => {
      const gymId = await firstGymId();
      const data = toolData(
        await callTool("update_equipment", {
          gymId,
          id: "barbell",
          bar: JSON.stringify({ lb: "45lb", kg: "20kg" }),
          plates: JSON.stringify([
            { weight: "45lb", num: 8 },
            { weight: "25lb", num: 2 },
          ]),
        })
      );
      expect(data.bar.lb).to.equal("45lb");
      expect(data.plates).to.deep.equal([
        { weight: "45lb", num: 8 },
        { weight: "25lb", num: 2 },
      ]);
    });

    it("clamps out-of-range plate counts and weights", async () => {
      const gymId = await firstGymId();
      const data = toolData(
        await callTool("update_equipment", {
          gymId,
          id: "barbell",
          plates: JSON.stringify([{ weight: "999999lb", num: 999999 }]),
          multiplier: "999999",
        })
      );
      expect(data.plates[0].num).to.equal(200);
      expect(data.plates[0].weight).to.equal("5000lb");
      expect(data.multiplier).to.equal(10);
    });

    it("rejects malformed weight strings", async () => {
      const gymId = await firstGymId();
      for (const weight of ["heavy", "...lb", "+.kg", "1.2.3lb", "lb", "45"]) {
        const res = await callTool("update_equipment", {
          gymId,
          id: "barbell",
          plates: JSON.stringify([{ weight, num: 4 }]),
        });
        expect(res.isError, `expected ${weight} to be rejected`).to.equal(true);
        expect(res.content[0].text).to.include("Invalid weight");
      }
    });

    it("does not silently coerce malformed weights into the stored equipment", async () => {
      const gymId = await firstGymId();
      const before = toolData(await callTool("get_equipment", { gymId, id: "barbell" }));
      await callTool("update_equipment", {
        gymId,
        id: "barbell",
        plates: JSON.stringify([{ weight: "...lb", num: 4 }]),
      });
      const after = toolData(await callTool("get_equipment", { gymId, id: "barbell" }));
      expect(after.plates).to.deep.equal(before.plates);
    });

    it("applies similarTo, useBodyweightForBar, and isAssisting", async () => {
      const gymId = await firstGymId();
      const data = toolData(
        await callTool("update_equipment", {
          gymId,
          id: "barbell",
          similarTo: "dumbbell",
          useBodyweightForBar: "true",
          isAssisting: "true",
        })
      );
      expect(data.similarTo).to.equal("dumbbell");
      expect(data.useBodyweightForBar).to.equal(true);
      expect(data.isAssisting).to.equal(true);
    });

    it("rejects similarTo that is not a built-in equipment key", async () => {
      const gymId = await firstGymId();
      const res = await callTool("update_equipment", { gymId, id: "barbell", similarTo: "not-real" });
      expect(res.isError).to.equal(true);
    });

    it("rejects a bar weight whose unit does not match the key", async () => {
      const gymId = await firstGymId();
      const res = await callTool("update_equipment", {
        gymId,
        id: "barbell",
        bar: JSON.stringify({ lb: "20kg" }),
      });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("must be expressed in lb");
    });

    it("rejects malformed booleans/numbers instead of silently coercing them", async () => {
      const gymId = await firstGymId();

      const badBool = await callTool("update_equipment", { gymId, id: "barbell", isDeleted: "yes" });
      expect(badBool.isError, "isDeleted: 'yes' should not silently become false").to.equal(true);

      const badNum = await callTool("update_equipment", { gymId, id: "barbell", multiplier: "abc" });
      expect(badNum.isError, "multiplier: 'abc' should not silently become NaN/clamp").to.equal(true);

      // The stringified valid forms still work (backward compat).
      const okBool = toolData(await callTool("update_equipment", { gymId, id: "barbell", isDeleted: "true" }));
      expect(okBool.isDeleted).to.equal(true);
      const okNum = toolData(await callTool("update_equipment", { gymId, id: "barbell", multiplier: "3" }));
      expect(okNum.multiplier).to.equal(3);
    });

    it("rejects an empty/whitespace name on update (no nameless equipment)", async () => {
      const gymId = await firstGymId();
      const created = toolData(await callTool("create_custom_equipment", { gymId, name: "Yoke" }));
      const res = await callTool("update_equipment", { gymId, id: created.id, name: "   " });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("empty");
    });

    it("rejects malformed JSON for structured fields", async () => {
      const gymId = await firstGymId();
      const res = await callTool("update_equipment", { gymId, id: "barbell", plates: "{not json" });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("valid JSON");
    });

    it("creates and gets custom equipment, soft-deletes it but keeps it in the list", async () => {
      const gymId = await firstGymId();
      const created = toolData(
        await callTool("create_custom_equipment", {
          gymId,
          name: "Resistance Rig",
          plates: JSON.stringify([{ weight: "10kg", num: 4 }]),
        })
      );
      expect(created.id).to.match(/^equipment-/);
      expect(created.isCustom).to.equal(true);
      expect(created.isDeleted).to.equal(false);
      expect(created.name).to.equal("Resistance Rig");

      const got = toolData(await callTool("get_equipment", { gymId, id: created.id }));
      expect(got.name).to.equal("Resistance Rig");

      const del = toolData(await callTool("update_equipment", { gymId, id: created.id, isDeleted: true }));
      expect(del.isDeleted).to.equal(true);

      // Soft-deleted equipment is kept in storage (and the list) so exercises that reference it for rounding don't dangle.
      const afterList = toolData(await callTool("list_equipment", { gymId }));
      const entry = afterList.equipment.find((e: any) => e.id === created.id);
      expect(entry.isDeleted).to.equal(true);
    });

    it("deletes and restores a built-in via update_equipment isDeleted; list always returns it", async () => {
      const gymId = await firstGymId();

      const deleted = toolData(await callTool("update_equipment", { gymId, id: "barbell", isDeleted: true }));
      expect(deleted.isDeleted).to.equal(true);

      const list = toolData(await callTool("list_equipment", { gymId }));
      const barbell = list.equipment.find((e: any) => e.id === "barbell");
      expect(barbell.isDeleted).to.equal(true);

      const got = toolData(await callTool("get_equipment", { gymId, id: "barbell" }));
      expect(got.isDeleted).to.equal(true);

      const restored = toolData(await callTool("update_equipment", { gymId, id: "barbell", isDeleted: false }));
      expect(restored.isDeleted).to.equal(false);
    });

    it("can update a soft-deleted equipment's config without restoring it", async () => {
      const gymId = await firstGymId();
      await callTool("update_equipment", { gymId, id: "barbell", isDeleted: true });
      const updated = toolData(
        await callTool("update_equipment", { gymId, id: "barbell", bar: JSON.stringify({ lb: "33lb" }) })
      );
      expect(updated.bar.lb).to.equal("33lb");
      expect(updated.isDeleted).to.equal(true);
    });

    it("404s when updating a non-existent equipment", async () => {
      const gymId = await firstGymId();
      const res = await callTool("update_equipment", { gymId, id: "equipment-missing", isDeleted: false });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("not found");
    });

    describe("setup", () => {
      const stack = { type: "stack", unit: "lb", ranges: [{ from: 10, to: 200, step: 10 }], pullRatio: 0.5 };

      it("returns the setup for every equipment", async () => {
        const gymId = await firstGymId();
        const barbell = toolData(await callTool("get_equipment", { gymId, id: "barbell" }));
        expect(barbell.setup.type).to.equal("plates");
        const list = toolData(await callTool("list_equipment", { gymId }));
        expect(list.equipment.every((e: any) => e.setup?.type != null)).to.equal(true);
      });

      it("replaces the setup and derives the flat fields from it", async () => {
        const gymId = await firstGymId();
        const updated = toolData(
          await callTool("update_equipment", { gymId, id: "cable", setup: stack, notes: "Seat 4" })
        );
        expect(updated.setup).to.deep.equal(stack);
        expect(updated.notes).to.equal("Seat 4");
        expect(updated.isFixed).to.equal(false);
        const got = toolData(await callTool("get_equipment", { gymId, id: "cable" }));
        expect(got.setup).to.deep.equal(stack);
      });

      it("accepts the setup as a JSON string", async () => {
        const gymId = await firstGymId();
        const updated = toolData(
          await callTool("update_equipment", { gymId, id: "cable", setup: JSON.stringify(stack) })
        );
        expect(updated.setup).to.deep.equal(stack);
      });

      it("pins the unit when the setup is not in the app unit", async () => {
        const gymId = await firstGymId();
        const kgStack = { ...stack, unit: "kg" };
        const updated = toolData(await callTool("update_equipment", { gymId, id: "cable", setup: kgStack }));
        expect(updated.unit).to.equal("kg");
        expect(updated.setup).to.deep.equal(kgStack);
      });

      it("rejects a setup sent together with the flat fields it replaces", async () => {
        const gymId = await firstGymId();
        const res = await callTool("update_equipment", { gymId, id: "cable", setup: stack, multiplier: 2 });
        expect(res.isError).to.equal(true);
        expect(res.content[0].text).to.include("Send either setup or multiplier");
      });

      it("rejects an invalid setup with the editor's message", async () => {
        const gymId = await firstGymId();
        const before = toolData(await callTool("get_equipment", { gymId, id: "cable" }));
        const res = await callTool("update_equipment", {
          gymId,
          id: "cable",
          setup: { ...stack, ranges: [{ from: 10, to: 200, step: 0 }] },
        });
        expect(res.isError).to.equal(true);
        expect(res.content[0].text).to.include("A step must be above 0.");
        const res2 = await callTool("update_equipment", { gymId, id: "cable", setup: { type: "rack", unit: "lb" } });
        expect(res2.isError).to.equal(true);
        const after = toolData(await callTool("get_equipment", { gymId, id: "cable" }));
        expect(after.setup).to.deep.equal(before.setup);
      });

      it("turns a stack into plates when a flat field is written", async () => {
        const gymId = await firstGymId();
        await callTool("update_equipment", { gymId, id: "cable", setup: stack });
        const updated = toolData(
          await callTool("update_equipment", { gymId, id: "cable", plates: [{ weight: "10lb", num: 4 }] })
        );
        expect(updated.setup.type).to.equal("plates");
      });

      it("creates custom equipment from a setup", async () => {
        const gymId = await firstGymId();
        const bands = {
          type: "bands",
          unit: "lb",
          bands: [
            { name: "Red", color: "red", weight: 15, num: 1 },
            { name: "Black", color: "black", weight: 30, num: 1 },
          ],
          combine: true,
          direction: "assists",
          bodyweight: {},
        };
        const created = toolData(await callTool("create_custom_equipment", { gymId, name: "Bands", setup: bands }));
        expect(created.setup).to.deep.equal(bands);
        expect(toolData(await callTool("get_equipment", { gymId, id: created.id })).setup).to.deep.equal(bands);
      });
    });

    it("accepts native JSON objects/arrays for structured fields (not just strings)", async () => {
      const gymId = await firstGymId();
      const data = toolData(
        await callTool("update_equipment", {
          gymId,
          id: "barbell",
          bar: { lb: "45lb", kg: "20kg" },
          plates: [
            { weight: "45lb", num: 4 },
            { weight: "10lb", num: 2 },
          ],
          fixed: ["10lb", "15lb"],
          multiplier: 2,
          isFixed: false,
        })
      );
      expect(data.bar.lb).to.equal("45lb");
      expect(data.plates).to.deep.equal([
        { weight: "45lb", num: 4 },
        { weight: "10lb", num: 2 },
      ]);
      expect(data.multiplier).to.equal(2);
    });

    it("creates a gym copying current equipment, then renames and deletes it", async () => {
      const created = toolData(await callTool("create_gym", { name: "Home" }));
      expect(created.name).to.equal("Home");
      expect(created.equipmentCount).to.be.greaterThan(0);

      const renamed = toolData(await callTool("update_gym", { gymId: created.id, name: "Garage", setCurrent: "true" }));
      expect(renamed.name).to.equal("Garage");
      expect(renamed.isCurrent).to.equal(true);

      const del = await callTool("delete_gym", { gymId: created.id });
      expect(del.isError).to.be.undefined;

      const list = toolData(await callTool("list_gyms"));
      expect(list.gyms.map((g: any) => g.id)).to.not.include(created.id);
    });

    it("accepts setCurrent as native boolean and rejects invalid forms", async () => {
      const a = toolData(await callTool("create_gym", { name: "Spot A" }));
      const viaBool = toolData(await callTool("update_gym", { gymId: a.id, setCurrent: true }));
      expect(viaBool.isCurrent).to.equal(true);

      const b = toolData(await callTool("create_gym", { name: "Spot B" }));
      const bad = await callTool("update_gym", { gymId: b.id, setCurrent: "yes" });
      expect(bad.isError, "setCurrent: 'yes' should not silently no-op").to.equal(true);

      // It really didn't switch — Spot A is still current.
      const list = toolData(await callTool("list_gyms"));
      expect(list.currentGymId).to.equal(a.id);
    });

    it("refuses to delete the last gym", async () => {
      const gymId = await firstGymId();
      const res = await callTool("delete_gym", { gymId });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("last gym");
    });

    it("edits to one gym do not leak into another", async () => {
      const baseGymId = await firstGymId();
      const home = toolData(await callTool("create_gym", { name: "Home" }));

      toolData(
        await callTool("update_equipment", {
          gymId: home.id,
          id: "barbell",
          bar: JSON.stringify({ lb: "33lb" }),
        })
      );

      const baseBarbell = toolData(await callTool("get_equipment", { gymId: baseGymId, id: "barbell" }));
      expect(baseBarbell.bar.lb).to.not.equal("33lb");
    });
  });

  describe("exercise data", () => {
    let token: string;

    beforeEach(async () => {
      token = await createOauthToken();
    });

    async function callTool(name: string, args?: Record<string, unknown>): Promise<any> {
      const result = await handler(buildMcpEvent(toolCall(name, args), authHeaders(token)), ctx);
      expect(result.statusCode).to.equal(200);
      return parseBody(result).result;
    }

    function toolData(res: any): any {
      expect(res.isError, res.content?.[0]?.text).to.be.undefined;
      return JSON.parse(res.content[0].text);
    }

    it("exposes every writable exercise-data field in the set tool schema", () => {
      const tool = mcpTools.find((t) => t.name === "set_exercise_data")!;
      const props = Object.keys(tool.inputSchema.properties);
      for (const field of EXERCISE_DATA_WRITABLE_FIELDS) {
        expect(props, `set_exercise_data is missing the '${field}' field`).to.include(field);
      }
    });

    it("sets, gets, lists and deletes exercise data", async () => {
      const set = toolData(await callTool("set_exercise_data", { key: "squat_barbell", rm1: "315lb", rounding: 5 }));
      expect(set.key).to.equal("squat_barbell");
      expect(set.exerciseName).to.equal("Squat");
      expect(set.rm1).to.equal("315lb");
      expect(set.rounding).to.equal(5);

      const got = toolData(await callTool("get_exercise_data", { key: "squat_barbell" }));
      expect(got.rm1).to.equal("315lb");

      const list = toolData(await callTool("list_exercise_data"));
      expect(list.exerciseData.map((e: any) => e.key)).to.include("squat_barbell");

      const del = toolData(await callTool("delete_exercise_data", { key: "squat_barbell" }));
      expect(del.deleted).to.equal(true);

      const after = await callTool("get_exercise_data", { key: "squat_barbell" });
      expect(after.isError).to.equal(true);
    });

    it("accepts native-JSON and string forms for structured args", async () => {
      const a = toolData(
        await callTool("set_exercise_data", { key: "benchPress", muscleMultipliers: { "Triceps Brachii": 1 } })
      );
      expect(a.muscleMultipliers["Triceps Brachii"]).to.equal(1);

      const b = toolData(
        await callTool("set_exercise_data", { key: "benchPress", muscleMultipliers: '{"Triceps Brachii":0.5}' })
      );
      expect(b.muscleMultipliers["Triceps Brachii"]).to.equal(0.5);
    });

    it("clears a single field when passed null", async () => {
      await callTool("set_exercise_data", { key: "deadlift_barbell", rm1: "405lb", notes: "brace hard" });
      const cleared = toolData(await callTool("set_exercise_data", { key: "deadlift_barbell", notes: null }));
      expect(cleared.notes).to.equal(undefined);
      expect(cleared.rm1).to.equal("405lb");
    });

    it("coerces isUnilateral from string and rejects garbage", async () => {
      const ok = toolData(await callTool("set_exercise_data", { key: "squat_barbell", isUnilateral: "true" }));
      expect(ok.isUnilateral).to.equal(true);

      const bad = await callTool("set_exercise_data", { key: "squat_barbell", isUnilateral: "maybe" });
      expect(bad.isError).to.equal(true);
    });

    it("clamps volumeMultiplier into a sane range and neutralizes garbage", async () => {
      const set = toolData(await callTool("set_exercise_data", { key: "shoulderPress_dumbbell", volumeMultiplier: 2 }));
      expect(set.volumeMultiplier).to.equal(2);

      const huge = toolData(
        await callTool("set_exercise_data", { key: "shoulderPress_dumbbell", volumeMultiplier: 1000 })
      );
      expect(huge.volumeMultiplier).to.equal(10);

      const negative = toolData(
        await callTool("set_exercise_data", { key: "shoulderPress_dumbbell", volumeMultiplier: -5 })
      );
      expect(negative.volumeMultiplier).to.equal(1);
    });

    it("sets, keeps and clears default warmups", async () => {
      const set = toolData(
        await callTool("set_exercise_data", {
          key: "squat_barbell",
          warmups: [
            { reps: 5, percentage: 50, timer: 30 },
            { numberOfSets: 2, reps: 3, weight: "135lb" },
          ],
        })
      );
      expect(set.warmups).to.eql([
        { numberOfSets: 1, reps: 5, percentage: 50, timer: 30 },
        { numberOfSets: 2, reps: 3, weight: "135lb" },
      ]);

      const kept = toolData(await callTool("set_exercise_data", { key: "squat_barbell", notes: "depth" }));
      expect(kept.warmups).to.have.length(2);

      const none = toolData(await callTool("set_exercise_data", { key: "squat_barbell", warmups: [] }));
      expect(none.warmups).to.eql([]);

      const builtin = toolData(await callTool("set_exercise_data", { key: "squat_barbell", warmups: null }));
      expect(builtin.warmups).to.equal(undefined);
    });

    it("sets a warmup threshold", async () => {
      const set = toolData(
        await callTool("set_exercise_data", {
          key: "squat_barbell",
          warmups: [{ reps: 5, percentage: 30, threshold: "120lb" }],
        })
      );
      expect(set.warmups).to.eql([{ numberOfSets: 1, reps: 5, percentage: 30, threshold: "120lb" }]);
    });

    it("rejects a warmup set with both a weight and a percentage", async () => {
      const res = await callTool("set_exercise_data", {
        key: "squat_barbell",
        warmups: [{ reps: 5, weight: "45lb", percentage: 80 }],
      });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("not both");
    });

    it("rejects an unknown exercise key", async () => {
      const res = await callTool("set_exercise_data", { key: "notARealExercise", rm1: "100lb" });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("Unknown exercise key");
    });

    it("404s getting exercise data that was never set", async () => {
      const res = await callTool("get_exercise_data", { key: "overheadPress_barbell" });
      expect(res.isError).to.equal(true);
    });

    it("hides an entry whose last field was cleared, but allows re-adding it (no tombstone block)", async () => {
      await callTool("set_exercise_data", { key: "squat_barbell", notes: "depth" });
      const cleared = toolData(await callTool("set_exercise_data", { key: "squat_barbell", notes: null }));
      expect(cleared.notes).to.equal(undefined);

      const get = await callTool("get_exercise_data", { key: "squat_barbell" });
      expect(get.isError).to.equal(true);

      const readded = toolData(await callTool("set_exercise_data", { key: "squat_barbell", rm1: "315lb" }));
      expect(readded.rm1).to.equal("315lb");
      const getAgain = toolData(await callTool("get_exercise_data", { key: "squat_barbell" }));
      expect(getAgain.rm1).to.equal("315lb");
    });

    it("rejects an unknown equipment suffix in the key", async () => {
      const res = await callTool("set_exercise_data", { key: "squat_notRealEquipment", rm1: "100lb" });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("Unknown equipment");
    });

    it("rejects a non-canonical key with extra underscore segments", async () => {
      const res = await callTool("set_exercise_data", { key: "squat_barbell_extra", rm1: "100lb" });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("Malformed exercise key");
    });

    it("advertises null for every clearable field in the set tool schema", () => {
      const tool = mcpTools.find((t) => t.name === "set_exercise_data")!;
      for (const field of EXERCISE_DATA_WRITABLE_FIELDS) {
        expect(tool.inputSchema.properties[field].type, `${field} should allow null`).to.include("null");
      }
    });

    it("treats per-gym null as 'None' (omitted from the returned map) and preserves it across updates", async () => {
      const gyms = toolData(await callTool("list_gyms"));
      const gymId = gyms.gyms[0].id;

      const none = toolData(
        await callTool("set_exercise_data", { key: "squat_barbell", equipment: { [gymId]: null } })
      );
      expect(none.equipment).to.deep.equal({});

      const upd = toolData(await callTool("set_exercise_data", { key: "squat_barbell", notes: "high bar" }));
      expect(upd.notes).to.equal("high bar");
      expect(upd.equipment).to.deep.equal({});
    });

    it("rejects an empty update (only key) with an error", async () => {
      const res = await callTool("set_exercise_data", { key: "squat_barbell" });
      expect(res.isError).to.equal(true);
      expect(res.content[0].text).to.include("At least one field");
    });
  });
});
