import { Children } from "react";
import { resolvedOrder, sectionGroups } from "../site-customization";

export default function OrderedMain({ page, order, children, ...props }) {
  const nodes = Children.toArray(children);
  const ids = sectionGroups[page]?.map(([id]) => id) || [];
  const rank = new Map(resolvedOrder(ids, order).map((id, index) => [id, index]));
  const movable = nodes.filter((node) => rank.has(node.props?.["data-layout-section"] || node.props?.layoutId));
  const fixed = nodes.filter((node) => !rank.has(node.props?.["data-layout-section"] || node.props?.layoutId));
  movable.sort((a, b) => rank.get(a.props["data-layout-section"] || a.props.layoutId) - rank.get(b.props["data-layout-section"] || b.props.layoutId));
  return <main {...props}>{fixed}{movable}</main>;
}
