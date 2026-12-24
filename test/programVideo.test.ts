import { expect } from "chai";
import "mocha";
import * as fs from "fs";
import * as path from "path";
import { ProgramVideo_fromFrontmatter, ProgramVideo_jsonLd, ProgramVideo_posterPath } from "../src/models/programVideo";
import { parseFrontmatter } from "../src/utils/programUtils";

const frontmatter = {
  videoId: "ILT4fHA02Fg",
  videoTitle: "GZCLP: what to do when you stall",
  videoDate: "2026-12-12T22:05:08Z",
  videoDuration: "PT43S",
};

describe("ProgramVideo", () => {
  it("reads the video from frontmatter", () => {
    expect(ProgramVideo_fromFrontmatter(frontmatter)).to.deep.equal({
      youtubeId: "ILT4fHA02Fg",
      title: "GZCLP: what to do when you stall",
      uploadDate: "2026-12-12T22:05:08Z",
      duration: "PT43S",
    });
  });

  it("returns nothing when a field is missing", () => {
    expect(ProgramVideo_fromFrontmatter({})).to.equal(undefined);
    expect(ProgramVideo_fromFrontmatter({ ...frontmatter, videoDate: undefined })).to.equal(undefined);
  });

  it("builds the VideoObject markup", () => {
    const video = ProgramVideo_fromFrontmatter(frontmatter)!;
    expect(ProgramVideo_jsonLd("gzclp", video, "A program.")).to.deep.equal({
      type: "VideoObject",
      name: "GZCLP: what to do when you stall",
      description: "A program.",
      thumbnailUrl: "https://www.liftosaur.com/images/programvideos/gzclp.jpg",
      uploadDate: "2026-12-12T22:05:08Z",
      duration: "PT43S",
      embedUrl: "https://www.youtube.com/embed/ILT4fHA02Fg",
    });
  });

  it("has all video fields and a poster for every builtin program with a video", () => {
    const root = path.resolve(__dirname, "..");
    const dir = path.join(root, "programs/builtin");
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md"))) {
      const { data } = parseFrontmatter(fs.readFileSync(path.join(dir, file), "utf8"));
      if (Object.keys(data).some((key) => key.startsWith("video"))) {
        expect(ProgramVideo_fromFrontmatter(data), file).to.not.equal(undefined);
        expect(fs.existsSync(path.join(root, ProgramVideo_posterPath(data.id as string))), file).to.equal(true);
      }
    }
  });
});
