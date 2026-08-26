import { TopicView } from "@/components/topic-view";

export const metadata = {
  title: "Topic Intelligence | News",
  description: "Continuous evolving models, daily deltas, clustered developments, and transparent multi-dimensional bias analyses.",
};

export default function HomePage() {
  return <TopicView slug="russia-ukraine-war" />;
}
