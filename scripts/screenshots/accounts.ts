import * as fs from "fs";
import * as path from "path";
import fetch from "node-fetch";
import { UserDao } from "../../lambda/dao/userDao";
import { FreeUserDao } from "../../lambda/dao/freeUserDao";
import { buildDi } from "../../lambda/utils/di";
import { ILogUtil } from "../../lambda/utils/log";
import { PasswordHash_hash } from "../../lambda/utils/passwordHash";
import { IStorage } from "../../src/types";
import {
  ScreenshotsAccountStorage_build,
  ScreenshotsAccountStorage_email,
  ScreenshotsAccountStorage_id,
} from "./accountStorage";
import {
  ScreenshotsFriends_clear,
  ScreenshotsFriends_of,
  ScreenshotsFriends_seed,
  ScreenshotsFriends_withRecentHistory,
} from "./friends";

const fixturePath = path.resolve(__dirname, "../../screenshots/fixtures/demo.json");
const fiftyYears = 1000 * 60 * 60 * 24 * 365 * 50;

export interface IScreenshotsAccounts {
  reset(simIndex: number): Promise<"created" | "reset">;
  seedFriends(simIndex: number): Promise<void>;
}

interface IResetOptions {
  nickname?: string;
  recentHistory?: boolean;
}

const quietLog: ILogUtil = { id: "screenshots", log: () => undefined, setUser: () => undefined };

export function ScreenshotsAccounts_open(password: string): IScreenshotsAccounts {
  const fixture: IStorage = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
  const di = buildDi(quietLog, fetch);
  const userDao = new UserDao(di);
  const freeUserDao = new FreeUserDao(di);
  const reset = async (simIndex: number, options: IResetOptions = {}): Promise<"created" | "reset"> => {
    const id = ScreenshotsAccountStorage_id(simIndex);
    const email = ScreenshotsAccountStorage_email(simIndex);
    const existing = await userDao.getById(id);
    const row =
      existing ??
      UserDao.build(id, email, { passwordHash: await PasswordHash_hash(password), emailVerifiedAt: Date.now() });
    const key =
      existing?.storage.subscription.key ?? (await freeUserDao.create(id, Date.now() + fiftyYears, true)).key;
    const now = Date.now();
    const built = ScreenshotsAccountStorage_build(fixture, { id, email, key, now });
    const dated = options.recentHistory ? ScreenshotsFriends_withRecentHistory(built, now) : built;
    const storage = { ...dated, settings: { ...dated.settings, nickname: options.nickname } };
    if (existing == null) {
      await userDao.create(row);
    }
    await ScreenshotsFriends_clear(di, id);
    await userDao.saveStorage(row, storage, "script_screenshots_accounts");
    return existing == null ? "created" : "reset";
  };
  return {
    reset: (simIndex) => reset(simIndex),
    seedFriends: async (simIndex) => {
      const { following, requester } = ScreenshotsFriends_of(simIndex);
      await Promise.all([
        reset(following.simIndex, { nickname: following.nickname, recentHistory: true }),
        reset(requester.simIndex, { nickname: requester.nickname, recentHistory: true }),
      ]);
      await ScreenshotsFriends_seed(di, {
        userId: ScreenshotsAccountStorage_id(simIndex),
        followingId: ScreenshotsAccountStorage_id(following.simIndex),
        requesterId: ScreenshotsAccountStorage_id(requester.simIndex),
        latestOwnRecordId: Math.max(...fixture.history.map((r) => r.id)),
      });
    },
  };
}

async function main(): Promise<void> {
  const count = parseInt(process.argv[2] || "", 10);
  const password = process.argv[3];
  if (!(count > 0) || !password) {
    console.log("usage: TS_NODE_TRANSPILE_ONLY=1 npx ts-node scripts/screenshots/accounts.ts <count> <password>");
    process.exit(1);
  }
  const accounts = ScreenshotsAccounts_open(password);
  for (let i = 0; i < count; i++) {
    const outcome = await accounts.reset(i);
    console.log(ScreenshotsAccountStorage_id(i), ScreenshotsAccountStorage_email(i), outcome);
  }
}

if (require.main === module) {
  main();
}
