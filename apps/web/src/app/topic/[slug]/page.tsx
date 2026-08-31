import { notFound } from "next/navigation";
import { LiveDataUnavailable } from "@/components/live-data-unavailable";
import { TopicView } from "@/components/topic-view";
import { CustomTopicPage } from "@/components/custom-topic-page";
import { BRAND_NAME } from "@/lib/brand";
import { getExactTopicBySlug } from "@/lib/mock-data";
import { loadTopicViewData } from "@/lib/server/topic-view";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const live = await loadTopicViewData(slug);
  const topic = live.source === "database" ? live.data?.topic : getExactTopicBySlug(slug);
  if (!topic) {
    if (slug.startsWith("custom-")) {
      return {
        title: `Local Topic | ${BRAND_NAME}`,
      };
    }
    return {
      title: `Topic Not Found | ${BRAND_NAME}`,
    };
  }
  return {
    title: `${topic.displayName} | ${BRAND_NAME}`,
    description: topic.description,
  };
}

export default async function TopicSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const live = await loadTopicViewData(slug);
  const topic = live.source === "database" ? live.data?.topic : getExactTopicBySlug(slug);

  if (!topic) {
    if (slug.startsWith("custom-")) {
      return <CustomTopicPage slug={slug} />;
    }
    notFound();
  }

  if (live.source === "unconfigured") {
    return <LiveDataUnavailable topicName={topic.displayName} />;
  }

  return (
    <TopicView
      slug={slug}
      initialTopic={live.source === "database" ? live.data?.topic : undefined}
      initialArticles={live.source === "database" ? live.data?.articles : undefined}
    />
  );
}
