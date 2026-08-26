import { notFound } from "next/navigation";
import { TopicView } from "@/components/topic-view";
import { getAllTopics, getTopicBySlug } from "@/lib/mock-data";

export async function generateStaticParams() {
  const topics = getAllTopics();
  return topics.map((t) => ({
    slug: t.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);
  if (!topic) {
    return {
      title: "Topic Not Found | News",
    };
  }
  return {
    title: `${topic.displayName} | Topic Intelligence`,
    description: topic.description,
  };
}

export default async function TopicSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);

  if (!topic) {
    notFound();
  }

  return <TopicView slug={slug} />;
}
