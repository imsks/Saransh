import DeckScreen from "@/components/stories/DeckScreen";
import DeckSkeleton from "@/components/stories/DeckSkeleton";

export default function ReadLoading() {
  return (
    <DeckScreen action={null}>
      <DeckSkeleton />
    </DeckScreen>
  );
}
