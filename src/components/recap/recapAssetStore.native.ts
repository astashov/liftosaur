import RNFS from "react-native-fs";
import { HostConfig_resolveUrl } from "../../utils/hostConfig";
import { IRecapDefinition } from "../../models/recap/recapTypes";
import { IRecapAssetsAction, RecapAssets_fileName, RecapAssets_missing } from "../../models/recap/recapAssets";

const PARALLEL_DOWNLOADS = 3;

function dirOf(def: IRecapDefinition): string {
  return `${RNFS.CachesDirectoryPath}/recap${def.id}`;
}

export function RecapAssetStore_dir(def: IRecapDefinition): string | undefined {
  return dirOf(def);
}

export async function RecapAssetStore_present(def: IRecapDefinition): Promise<Set<string>> {
  const dir = dirOf(def);
  try {
    if (!(await RNFS.exists(dir))) {
      return new Set();
    }
    const items = await RNFS.readDir(dir);
    return new Set(items.filter((i) => i.isFile() && !i.name.endsWith(".part")).map((i) => i.name));
  } catch {
    return new Set();
  }
}

async function download(dir: string, path: string): Promise<void> {
  const file = `${dir}/${RecapAssets_fileName(path)}`;
  const tmp = `${file}.part`;
  try {
    const result = await RNFS.downloadFile({ fromUrl: HostConfig_resolveUrl(path), toFile: tmp }).promise;
    if (result.statusCode === 200) {
      await RNFS.moveFile(tmp, file);
    } else {
      await RNFS.unlink(tmp).catch(() => undefined);
    }
  } catch {
    await RNFS.unlink(tmp).catch(() => undefined);
  }
}

export async function RecapAssetStore_sync(def: IRecapDefinition, action: IRecapAssetsAction): Promise<void> {
  const dir = dirOf(def);
  if (action === "delete") {
    if (await RNFS.exists(dir)) {
      await RNFS.unlink(dir).catch(() => undefined);
    }
    return;
  }
  if (action !== "download") {
    return;
  }
  await RNFS.mkdir(dir);
  const queue = RecapAssets_missing(await RecapAssetStore_present(def));
  const worker = async (): Promise<void> => {
    for (let path = queue.shift(); path != null; path = queue.shift()) {
      await download(dir, path);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));
}
