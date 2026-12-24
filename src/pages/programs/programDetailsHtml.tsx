import type { JSX } from "react";
import { IJsonLd, IJsonLdFAQEntry, Page } from "../../components/page";
import { FaqMarkdown_parse } from "../../utils/faqMarkdown";
import { IProgramIndexEntry } from "../../models/program";
import { ProgramVideo_jsonLd } from "../../models/programVideo";
import { IProgram } from "../../types";
import { ProgramDetailsContent } from "./programDetailsContent";

interface IProps {
  program: IProgram;
  fullDescription?: string;
  faq?: string;
  userAgent?: string;
  client: Window["fetch"];
  isLoggedIn?: boolean;
  indexEntry?: IProgramIndexEntry;
}

export function ProgramDetailsHtml(props: IProps): JSX.Element {
  const { program, indexEntry } = props;
  const { client, isLoggedIn, ...data } = props;
  const title = `${program.name} Workout Program - Free Tracker & Guide | Liftosaur`;
  const url = `https://www.liftosaur.com/programs/${program.id}`;
  const description = buildMetaDescription(program, indexEntry);
  const faqEntries = props.faq ? FaqMarkdown_parse(props.faq) : [];
  const jsonLd = buildJsonLd(program, indexEntry, url, description, faqEntries);

  return (
    <Page
      css={["programdetails"]}
      js={["programdetails"]}
      title={title}
      description={description}
      ogDescription={description}
      canonical={url}
      ogUrl={url}
      ogImage={`https://www.liftosaur.com/programimage/${program.id}`}
      jsonLd={jsonLd}
      maxWidth={1200}
      maxBodyWidth={10000}
      data={data}
      postHead={
        <>
          <link href="https://cdnjs.cloudflare.com/ajax/libs/prism/1.21.0/themes/prism.min.css" rel="stylesheet" />
          <link rel="alternate" type="text/markdown" href={`${url}.md`} />
        </>
      }
      client={client}
      isLoggedIn={!!props.isLoggedIn}
      preloadMono
    >
      <ProgramDetailsContent {...props} client={props.client} />
    </Page>
  );
}

function buildMetaDescription(program: IProgram, indexEntry?: IProgramIndexEntry): string {
  const short = indexEntry?.shortDescription || program.shortDescription || program.description;
  if (!short) {
    return `${program.name} workout program - exercises, sets, reps, muscles worked, and progressive overload. Free on Liftosaur.`;
  }
  const suffix = ` Free on Liftosaur.`;
  const maxLen = 155 - suffix.length;
  const trimmed = short.length > maxLen ? short.substring(0, maxLen - 3) + "..." : short;
  return trimmed + suffix;
}

function buildJsonLd(
  program: IProgram,
  indexEntry: IProgramIndexEntry | undefined,
  url: string,
  description: string,
  faqEntries: IJsonLdFAQEntry[]
): IJsonLd[] {
  const article: IJsonLd = {
    type: "Article",
    headline: `${program.name} Workout Program`,
    description,
    author: program.author,
    image: `https://www.liftosaur.com/programimage/${program.id}`,
    mainEntityOfPage: url,
    ...(indexEntry?.datePublished ? { datePublished: indexEntry.datePublished } : {}),
    ...(indexEntry?.dateModified ? { dateModified: indexEntry.dateModified } : {}),
  };

  const breadcrumbs: IJsonLd = {
    type: "BreadcrumbList",
    items: [
      { name: "Home", url: "https://www.liftosaur.com" },
      { name: "Programs", url: "https://www.liftosaur.com/programs" },
      { name: `${program.name} Program` },
    ],
  };

  const app: IJsonLd = {
    type: "SoftwareApplication",
    name: `Liftosaur - ${program.name} Tracker`,
    applicationCategory: "HealthApplication",
    operatingSystem: "iOS, Android, Web",
    url: "https://www.liftosaur.com",
    price: "0",
    priceCurrency: "USD",
    ...(indexEntry?.frequency
      ? { featureList: `${program.name} program, ${indexEntry.frequency}x/week, automatic progressive overload` }
      : {}),
  };

  const result: IJsonLd[] = [article, breadcrumbs, app];
  if (faqEntries.length > 0) {
    result.push({ type: "FAQPage", questions: faqEntries });
  }
  if (indexEntry?.video) {
    result.push(ProgramVideo_jsonLd(program.id, indexEntry.video, description));
  }
  return result;
}
