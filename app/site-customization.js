export const paletteDefaults = {
  background: "#f8f2e9",
  surface: "#fff9f1",
  text: "#342719",
  muted: "#706252",
  accent: "#b7742a",
  button: "#342719",
  buttonText: "#ffffff",
  border: "#e6d8c5",
  soft: "#f2e4d1",
  warm: "#fbe3c0",
  highlight: "#f4d09a",
};

export const paletteLabels = {
  background: "Nền trang", surface: "Nền thẻ", text: "Chữ chính", muted: "Chữ phụ",
  accent: "Màu nhấn", button: "Nền nút", buttonText: "Chữ nút", border: "Đường viền", soft: "Nền nhấn nhẹ",
  warm: "Nền khối ấm", highlight: "Màu nhấn sáng",
};

export const sectionGroups = {
  home: [
    ["intro", "Giới thiệu ngắn"], ["solutions", "Giải pháp"], ["promise", "Sứ mệnh và tầm nhìn"],
    ["menu", "Thực đơn"], ["process", "Quy trình hợp tác"], ["gallery", "Hình ảnh thực tế"],
    ["certificates", "Chứng chỉ"], ["documents", "Tài liệu"], ["news", "Góc chia sẻ"], ["faq", "Câu hỏi thường gặp"],
  ],
  about: [
    ["intro", "Giới thiệu công ty"], ["organization", "Sơ đồ tổ chức"], ["mission", "Sứ mệnh và tầm nhìn"],
    ["values", "Giá trị cốt lõi"], ["kitchen", "Thiết lập bếp"], ["processing", "Quy trình chế biến"],
    ["certificates", "Chứng chỉ"], ["gallery", "Hình ảnh thực tế"],
  ],
  services: [["details", "Các giải pháp"], ["process", "Quy trình hợp tác"]],
};

export const itemGroups = {
  "home.solutions": { label: "Thẻ giải pháp", ids: ["nha-may", "van-phong", "hop-dong"] },
  "home.news": { label: "Bài viết", ids: ["standard-industrial-meal-supply-criteria", "proper-food-selection-and-storage", "balanced-nutritious-and-tasty-meals"] },
  "about.values": { label: "Giá trị cốt lõi", ids: ["care", "ethics", "respect", "compliance"] },
  "services.details": { label: "Chi tiết giải pháp", ids: ["nha-may", "van-phong", "hop-dong"] },
  "shared.process": { label: "Bước hợp tác", ids: ["01", "02", "03", "04"] },
  "shared.gallery": { label: "Nhóm ảnh giới thiệu", ids: ["service", "kitchen", "team-activities", "delivery"] },
};

export const colorBlocks = [
  ["shared.header", "Đầu trang"], ["shared.pageIntro", "Mở đầu trang con"], ["shared.footer", "Chân trang"],
  ["home.hero", "Trang chủ · Mở đầu"],
  ...sectionGroups.home.map(([id, label]) => [`home.${id}`, `Trang chủ · ${label}`]),
  ...sectionGroups.about.map(([id, label]) => [`about.${id}`, `Giới thiệu · ${label}`]),
  ...sectionGroups.services.map(([id, label]) => [`services.${id}`, `Dịch vụ · ${label}`]),
  ["contact.details", "Liên hệ · Thông tin và biểu mẫu"],
  ["news.list", "Góc chia sẻ · Danh sách"],
  ["gallery.list", "Thư viện · Danh sách"],
  ["menus.catalog", "Thực đơn · Danh sách"], ["menus.detail", "Thực đơn · Chi tiết"], ["menus.related", "Thực đơn · Gợi ý khác"],
  ["news.article", "Bài viết · Nội dung"], ["privacy.content", "Chính sách bảo mật"],
];

export const blockColorKeys = ["background", "text", "muted", "accent", "button", "buttonText"];
export const cssVariables = {
  background: "--cream", surface: "--paper", text: "--ink", muted: "--muted",
  accent: "--brand-accent", button: "--brand-button", buttonText: "--button-text",
  border: "--line", soft: "--soft", warm: "--warm", highlight: "--gold-soft",
};

export function normalizeTheme(theme = {}) {
  if (!theme || typeof theme !== "object" || Array.isArray(theme)) return {};
  const { accent, button, ...rest } = theme;
  const legacy = Object.fromEntries([["accent", accent], ["button", button]].filter(([, value]) => value !== undefined));
  if (!Object.keys(legacy).length) return theme;
  return { ...rest, global: { ...legacy, ...(theme.global || {}) } };
}

export function resolvedOrder(defaultIds, savedIds) {
  if (!Array.isArray(savedIds)) return [...defaultIds];
  const allowed = new Set(defaultIds);
  return [...new Set(savedIds.filter((id) => allowed.has(id))), ...defaultIds.filter((id) => !savedIds.includes(id))];
}

export function sortItems(items, savedIds, getId) {
  const order = resolvedOrder(items.map((item) => String(getId(item))), savedIds);
  const rank = new Map(order.map((id, index) => [id, index]));
  return [...items].sort((a, b) => rank.get(String(getId(a))) - rank.get(String(getId(b))));
}

export function themeStyle(theme = {}) {
  const global = theme.global || {};
  const variables = Object.fromEntries(Object.entries(cssVariables).map(([key, variable]) => [variable, global[key] || theme[key] || paletteDefaults[key]]));
  variables["--orange"] = global.accent || theme.accent || "#f7911b";
  return variables;
}

export function blockCss(blocks = {}) {
  return Object.entries(blocks).filter(([id]) => colorBlocks.some(([known]) => known === id)).map(([id, colors]) => {
    const selector = `[data-theme-block="${id}"]`;
    const color = (key) => /^#[0-9a-fA-F]{6}$/.test(colors?.[key] || "") ? colors[key] : "";
    const rules = [];
    if (color("background")) rules.push(`background-color:${color("background")}!important`);
    if (color("text")) rules.push(`color:${color("text")}!important`);
    if (color("accent")) rules.push(`--brand-accent:${color("accent")};--orange:${color("accent")}`);
    if (color("button")) rules.push(`--brand-button:${color("button")}`);
    if (color("buttonText")) rules.push(`--button-text:${color("buttonText")}`);
    const muted = color("muted") || color("text");
    const nested = muted ? `${selector} p,${selector} small{color:${muted}!important}` : "";
    const headings = color("text") ? `${selector} h1,${selector} h2,${selector} h3,${selector} h4,${selector} .eyebrow{color:${color("text")}!important}` : "";
    const footerText = id === "shared.footer" && color("text") ? `${selector} a,${selector} span,${selector} .footer-label{color:${color("text")}!important}` : "";
    const promise = id === "home.promise" && color("background") ? `${selector} .promise-copy,${selector} .promise-values{background-color:${color("background")}!important}` : "";
    return `${selector}{${rules.join(";")}}${nested}${headings}${footerText}${promise}`;
  }).join("\n");
}
