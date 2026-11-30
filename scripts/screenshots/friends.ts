import { FollowDao, IFollowDao } from "../../lambda/dao/followDao";
import { FollowInviteDao } from "../../lambda/dao/followInviteDao";
import { ReactionDao } from "../../lambda/dao/reactionDao";
import { IDI } from "../../lambda/utils/di";
import { Follows_newRequestId } from "../../lambda/utils/follows";
import { IFollowPermissions } from "../../src/models/follow";
import { IHistoryRecord, IStorage } from "../../src/types";

const dayMs = 24 * 60 * 60 * 1000;

export interface IScreenshotsFriend {
  simIndex: number;
  nickname: string;
}

export function ScreenshotsFriends_of(simIndex: number): {
  following: IScreenshotsFriend;
  requester: IScreenshotsFriend;
} {
  return {
    following: { simIndex: 100 + simIndex * 2, nickname: "Sam" },
    requester: { simIndex: 101 + simIndex * 2, nickname: "Jordan" },
  };
}

export function ScreenshotsFriends_withRecentHistory(storage: IStorage, now: number): IStorage {
  const latest = Math.max(...storage.history.map((r) => r.startTime));
  const shift = now - dayMs - latest;
  const history: IHistoryRecord[] = storage.history.map((r) => ({
    ...r,
    id: r.id + shift,
    startTime: r.startTime + shift,
    endTime: r.endTime != null ? r.endTime + shift : undefined,
    updatedAt: r.updatedAt != null ? r.updatedAt + shift : undefined,
    date: new Date(Date.parse(r.date) + shift).toISOString(),
    intervals: r.intervals?.map(([start, end]) => [start + shift, end != null ? end + shift : undefined]),
  }));
  return { ...storage, history };
}

export async function ScreenshotsFriends_clear(di: IDI, userId: string): Promise<void> {
  await Promise.all([
    new FollowDao(di).removeAllForUser(userId),
    new ReactionDao(di).removeAllForUser(userId),
    new FollowInviteDao(di).removeAllForUser(userId),
  ]);
}

function follow(
  followerId: string,
  followeeId: string,
  status: IFollowDao["status"],
  permissions: IFollowPermissions
): IFollowDao {
  return { followerId, followeeId, status, requestId: Follows_newRequestId(), permissions, createdAt: Date.now() };
}

export async function ScreenshotsFriends_seed(
  di: IDI,
  args: { userId: string; followingId: string; requesterId: string; latestOwnRecordId: number }
): Promise<void> {
  const followDao = new FollowDao(di);
  const coach: IFollowPermissions = { notes: true, programs: true };
  await Promise.all([
    followDao.put(follow(args.userId, args.followingId, "approved", coach)),
    followDao.put(follow(args.followingId, args.userId, "approved", coach)),
    followDao.put(follow(args.requesterId, args.userId, "pending", { notes: false, programs: false })),
    new ReactionDao(di).put({
      ownerId: args.userId,
      recordId: args.latestOwnRecordId,
      reactorId: args.followingId,
      reaction: "dino_fire",
      createdAt: Date.now(),
    }),
  ]);
}
