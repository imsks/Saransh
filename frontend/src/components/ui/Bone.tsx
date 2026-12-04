import { cx } from "./styles";

/** One shimmering placeholder shape; size and corners come from `className`. */
export default function Bone({ className }: { className: string }) {
  return <div aria-hidden="true" className={cx("skeleton", className)} />;
}
