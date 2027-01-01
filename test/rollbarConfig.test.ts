import "mocha";
import { expect } from "chai";
import { RollbarUtils_config } from "../src/utils/rollbar";

describe("RollbarUtils_config", () => {
  const names = ["window", "__ENV__", "__FULL_COMMIT_HASH__"];
  let originals: Map<string, PropertyDescriptor | undefined>;

  function setGlobal(name: string, value: unknown): void {
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }

  beforeEach(() => {
    originals = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
    setGlobal("__FULL_COMMIT_HASH__", "abc");
  });

  afterEach(() => {
    for (const [name, descriptor] of originals) {
      if (descriptor) {
        Object.defineProperty(globalThis, name, descriptor);
      } else {
        Reflect.deleteProperty(globalThis, name);
      }
    }
  });

  it("is enabled in production when the page has a token", () => {
    setGlobal("__ENV__", "production");
    setGlobal("window", { _rollbarConfig: { accessToken: "token" } });
    expect(RollbarUtils_config().enabled).to.equal(true);
  });

  it("stays off in a production build without a token", () => {
    setGlobal("__ENV__", "production");
    setGlobal("window", { _rollbarConfig: { accessToken: "" } });
    expect(RollbarUtils_config().enabled).to.equal(false);
  });

  it("stays off in development even with a token", () => {
    setGlobal("__ENV__", "development");
    setGlobal("window", { _rollbarConfig: { accessToken: "token" } });
    expect(RollbarUtils_config().enabled).to.equal(false);
  });
});
