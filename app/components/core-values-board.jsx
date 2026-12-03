import { coreValues } from "../data";
import { editorContent } from "../editor-content";
import { sortItems } from "../site-customization";

const valueIds = ["care", "ethics", "respect", "compliance"];

export default function CoreValuesBoard() {
  return (
    <div className="core-values-board">
      <ol className="core-values-grid" data-layout-group="about.values">
        {sortItems(coreValues.map((value, index) => ({ ...value, layoutId: valueIds[index] })), editorContent.layout?.items?.["about.values"], (value) => value.layoutId).map((value, index) => (
          <li key={value.layoutId} className="core-value" data-layout-item={value.layoutId}>
            <span className="core-value-number" aria-hidden="true" data-layout-number>
              {index + 1}
            </span>
            <h3>{value.title}</h3>
            <p>{value.text}</p>
          </li>
        ))}
      </ol>
      <div className="core-values-badge" aria-hidden="true">
        <span>Giá trị</span>
        <strong>Cốt lõi</strong>
        <small>của Thúy Luân</small>
      </div>
    </div>
  );
}
