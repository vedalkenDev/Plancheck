import { ScanMark } from "@/components/brand";

export default function Loading() {
  return (
    <div className="grid min-h-svh place-items-center bg-background" role="status">
      <div className="size-20">
        <ScanMark />
        <span className="sr-only">Loading PlanCheck</span>
      </div>
    </div>
  );
}
