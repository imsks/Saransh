import { Bone } from "@/components/ui";

const stateChips = ["w-32", "w-20", "w-[140px]", "w-[104px]", "w-[118px]", "w-20"];
const topicChips = ["w-[76px]", "w-[92px]", "w-[104px]", "w-[72px]", "w-[170px]"];

function Label({ width }: { width: string }) {
  return <Bone className={`mt-1.5 h-3 ${width}`} />;
}

function Chips({ widths }: { widths: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {widths.map((width) => (
        <Bone key={width} className={`h-11 rounded-full ${width}`} />
      ))}
    </div>
  );
}

/** The onboarding form's shape while it loads; it appears only after 300ms. */
export default function OnboardingSkeleton() {
  return (
    <div className="reveal-late flex flex-col gap-3.5">
      <p role="status" className="sr-only">
        Loading your setup
      </p>
      <Bone className="h-[26px] w-[46%] rounded-full" />
      <Bone className="mt-2.5 h-[30px] w-[62%]" />
      <Label width="w-[40%]" />
      <Bone className="h-12 w-full rounded" />
      <Label width="w-[22%]" />
      <Bone className="h-12 w-full rounded" />
      <Chips widths={stateChips} />
      <Label width="w-[24%]" />
      <Chips widths={topicChips} />
      <Bone className="mt-7 h-[52px] w-full rounded-xl" />
    </div>
  );
}
