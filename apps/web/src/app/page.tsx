import { TopicView } from "@/components/topic-view";
import { LiveDataUnavailable } from "@/components/live-data-unavailable";
import { BRAND_DESCRIPTION, BRAND_NAME } from "@/lib/brand";
import { loadTopicViewData } from "@/lib/server/topic-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: `Living Briefings | ${BRAND_NAME}`,
  description: BRAND_DESCRIPTION,
};

export default async function HomePage() {
  const live = await loadTopicViewData("russia-ukraine-war");
  if (live.source === "unconfigured") {
    return <LiveDataUnavailable topicName="Russia–Ukraine War" />;
  }
  return (
    <TopicView
      slug="russia-ukraine-war"
      initialTopic={live.source === "database" ? live.data?.topic : undefined}
      initialArticles={live.source === "database" ? live.data?.articles : undefined}
    />
  );
}
