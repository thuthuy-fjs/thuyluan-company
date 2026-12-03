"use client";

import { useState } from "react";
import { blockColorKeys, colorBlocks, paletteDefaults, paletteLabels } from "../site-customization";

function contrast(first, second) {
  const luminance = (hex) => {
    const rgb = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
    const linear = rgb.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  };
  const a = luminance(first), b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function ColorField({ label, value, inherited, onChange, onReset }) {
  return <div className={`admin-color-field${value ? " is-custom" : ""}`}>
    <div className="admin-color-field-heading">
      <strong>{label}</strong>
      {onReset && <span>{value ? "Màu riêng" : "Theo màu chung"}</span>}
    </div>
    <label className="admin-color-picker">
      <input type="color" aria-label={`Chọn màu ${label}`} value={value || inherited} onChange={(event) => onChange(event.target.value)} />
      <code>{value || inherited}</code>
    </label>
    {onReset && value && <button className="admin-color-field-reset" type="button" onClick={onReset}>Dùng màu chung</button>}
  </div>;
}

const blockPage = (id) => {
  if (id === "shared.process" || id === "shared.gallery") return "/";
  if (id.startsWith("home.")) return "/";
  if (id.startsWith("about.")) return "/about/";
  if (id.startsWith("services.")) return "/services/";
  if (id.startsWith("contact.")) return "/contacts/";
  if (id === "news.list") return "/news/";
  if (id === "news.article") return "/news/standard-industrial-meal-supply-criteria/";
  if (id === "gallery.list") return "/galleries/";
  if (id === "menus.catalog") return "/menus/";
  if (id.startsWith("menus.")) return "/menus/industrial-meal-01/";
  if (id === "privacy.content") return "/privacy-policies/";
  return null;
};

export function ColorEditor({ theme, onChange, onSelectBlock }) {
  const [block, setBlock] = useState(colorBlocks[0][0]);
  const global = theme?.global || {};
  const overrides = theme?.blocks?.[block] || {};
  const setGlobal = (key, value) => onChange({ ...theme, global: { ...global, [key]: value } });
  const setBlockColor = (key, value) => {
    const next = { ...overrides };
    if (value) next[key] = value;
    else delete next[key];
    const blocks = { ...(theme?.blocks || {}) };
    if (Object.keys(next).length) blocks[block] = next;
    else delete blocks[block];
    const updated = { ...theme };
    if (Object.keys(blocks).length) updated.blocks = blocks;
    else delete updated.blocks;
    onChange(updated);
  };
  const resetBlockColors = () => {
    const blocks = { ...(theme?.blocks || {}) };
    delete blocks[block];
    const updated = { ...theme };
    if (Object.keys(blocks).length) updated.blocks = blocks;
    else delete updated.blocks;
    onChange(updated);
  };
  const pageText = global.text || paletteDefaults.text;
  const pageBg = global.background || paletteDefaults.background;
  const buttonText = global.buttonText || paletteDefaults.buttonText;
  const buttonBg = global.button || paletteDefaults.button;
  const blockBackground = overrides.background || global.background || paletteDefaults.background;
  const blockText = overrides.text || global.text || paletteDefaults.text;
  const blockButton = overrides.button || global.button || paletteDefaults.button;
  const blockButtonText = overrides.buttonText || global.buttonText || paletteDefaults.buttonText;
  return <div className="admin-design-panel">
    <section className="admin-design-section" aria-labelledby="admin-global-colors-title">
      <div className="admin-design-heading">
        <div>
          <h2 id="admin-global-colors-title">Bảng màu toàn trang</h2>
          <p>Màu chung áp dụng cho nền, chữ, nút và thẻ trên website.</p>
        </div>
        <button className="admin-design-reset" type="button" disabled={!Object.keys(global).length} onClick={() => { const updated = { ...theme }; delete updated.global; onChange(updated); }}>↶ Khôi phục bảng màu gốc</button>
      </div>
      <div className="admin-color-grid">
        {Object.keys(paletteDefaults).map((key) => <ColorField key={key} label={paletteLabels[key]} value={global[key]} inherited={paletteDefaults[key]} onChange={(value) => setGlobal(key, value)} />)}
      </div>
      {(contrast(pageText, pageBg) < 4.5 || contrast(pageText, global.surface || paletteDefaults.surface) < 4.5 || contrast(buttonText, buttonBg) < 4.5) && <p className="admin-design-warning" role="status">Màu chữ và màu nền đang khá gần nhau; hãy xem lại khả năng đọc trước khi xuất bản.</p>}
    </section>
    <section className="admin-design-section" aria-labelledby="admin-block-colors-title">
      <div className="admin-design-heading">
        <div>
          <h2 id="admin-block-colors-title">Màu riêng từng khối</h2>
          <p>Chọn một khối để chỉnh màu riêng. Khi khôi phục, khối sẽ dùng màu chung của trang.</p>
        </div>
        <button className="admin-design-reset" type="button" disabled={!Object.keys(overrides).length} onClick={resetBlockColors}>↶ Khôi phục màu gốc của khối</button>
      </div>
      <div className="admin-design-block-controls">
        <label className="admin-design-select">Chọn khối
          <select value={block} onChange={(event) => { setBlock(event.target.value); const path = blockPage(event.target.value); if (path) onSelectBlock?.(path); }}>{colorBlocks.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        </label>
        <span className="admin-design-block-status">{Object.keys(overrides).length ? `${Object.keys(overrides).length} màu riêng đang áp dụng` : "Đang dùng bảng màu chung"}</span>
      </div>
      <div className="admin-color-grid">
        {blockColorKeys.map((key) => <ColorField key={key} label={paletteLabels[key]} value={overrides[key]} inherited={global[key] || paletteDefaults[key]} onChange={(value) => setBlockColor(key, value)} onReset={() => setBlockColor(key, "")} />)}
      </div>
      {(contrast(blockText, blockBackground) < 4.5 || contrast(blockButtonText, blockButton) < 4.5) && <p className="admin-design-warning" role="status">Màu của khối này có thể khó đọc. Hãy kiểm tra bản xem trước.</p>}
    </section>
  </div>;
}
