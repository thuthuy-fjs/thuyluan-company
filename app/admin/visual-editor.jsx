"use client";

import { useEffect, useRef, useState } from "react";
import { articles, meals } from "../data";
import { sliderSlotLabel } from "../slider-slots";
import ImageSelect from "./image-select";
import {
  blockCss,
  itemGroups,
  resolvedOrder,
  sectionGroups,
  themeStyle,
} from "../site-customization";

const pages = [
  { path: "/", label: "Trang chủ" },
  { path: "/about/", label: "Về chúng tôi" },
  { path: "/services/", label: "Dịch vụ" },
  { path: "/menus/", label: "Thực đơn" },
  { path: "/contacts/", label: "Nhận báo giá" },
  { path: "/news/", label: "Góc chia sẻ" },
  ...meals.map((item) => ({ path: `/menus/${item.slug}/`, label: item.name })),
  ...articles.map((item) => ({
    path: `/news/${item.slug}/`,
    label: item.title,
  })),
];

const normalize = (value) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim();

export default function VisualEditor({
  fields,
  savedText,
  publishedText = {},
  draftText,
  onChange,
  buttons,
  onButtonChange,
  onImageChange,
  onImageUpload,
  onSliderUpload,
  onSliderChange,
  sliderImages = {},
  replacements,
  media,
  deletedIds = [],
  theme = {},
  layout = {},
  onLayoutChange,
  initialPage = "/",
  readOnly = false,
}) {
  const frameRef = useRef(null);
  const nodesRef = useRef(new Map());
  const annotateRef = useRef(null);
  const syncImagesRef = useRef(null);
  const syncDesignRef = useRef(null);
  const layoutRef = useRef(layout);
  const onLayoutChangeRef = useRef(onLayoutChange);
  const reorderSelectionRef = useRef(false);
  const [page, setPage] = useState(initialPage);
  const [device, setDevice] = useState("desktop");
  const [selectedId, setSelectedId] = useState("");
  const [selectedButton, setSelectedButton] = useState("");
  const [selectedImageId, setSelectedImageId] = useState("");
  const [selectedSlider, setSelectedSlider] = useState("");
  const [sliderSlots, setSliderSlots] = useState([]);
  const [frameReady, setFrameReady] = useState(false);
  const selectedField = fields.find((field) => field.id === selectedId);
  layoutRef.current = layout;
  onLayoutChangeRef.current = onLayoutChange;

  const annotate = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.body) return;
    const nodes = new Map();
    const byValue = new Map();
    for (const field of fields) {
      for (const value of new Set([
        draftText[field.id],
        savedText[field.id] ?? field.defaultValue,
        publishedText[field.id] ?? field.defaultValue,
        field.defaultValue,
      ])) {
        const key = normalize(value);
        if (!key) continue;
        byValue.set(key, [...(byValue.get(key) || []), field.id]);
      }
    }
    const register = (id, node, element) => {
      if (!node || !element) return;
      if (element.dataset.adminField && element.dataset.adminField !== id) {
        const wrapper = doc.createElement("span");
        wrapper.style.color = "inherit";
        node.parentNode.insertBefore(wrapper, node);
        wrapper.append(node);
        element = wrapper;
      }
      element.dataset.adminField = id;
      nodes.set(id, [...(nodes.get(id) || []), node]);
    };
    const chooseId = (ids) => {
      if (ids.length === 1) return ids[0];
      const preferred =
        page === "/"
          ? ["home."]
          : page.startsWith("/services/")
            ? ["services.", "solutions."]
            : page.startsWith("/about/")
              ? ["about."]
              : page.startsWith("/contacts/")
                ? ["contact."]
                : page.startsWith("/menus/industrial-meal-")
                  ? [`meals.${Number(page.match(/-(\d+)\/$/)?.[1])}.`]
                  : page.startsWith("/news/") && page !== "/news/"
                    ? [`articles.${page.split("/")[2]}.`]
                    : [];
      for (const prefix of preferred) {
        const matches = ids.filter((id) => id.startsWith(prefix));
        if (matches.length === 1) return matches[0];
      }
      return null;
    };
    for (const element of doc.querySelectorAll("[data-editor-id]")) {
      const id = element.dataset.editorId;
      if (!fields.some((field) => field.id === id)) continue;
      const direct = [...element.childNodes].find(
        (node) => node.nodeType === Node.TEXT_NODE && normalize(node.nodeValue),
      );
      register(id, direct, element);
    }
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    for (const node of textNodes) {
      const element = node.parentElement;
      if (
        !element ||
        element.closest(
          "script, style, noscript, textarea, option, .admin-drag-handle",
        ) ||
        element.parentElement?.closest("[data-admin-field]")
      )
        continue;
      if (
        element.dataset.adminField &&
        nodes.get(element.dataset.adminField)?.includes(node)
      )
        continue;
      const ids = [...new Set(byValue.get(normalize(node.nodeValue)) || [])];
      const id = chooseId(ids);
      if (id) register(id, node, element);
    }
    let style = doc.getElementById("admin-visual-style");
    if (!style) {
      style = doc.createElement("style");
      style.id = "admin-visual-style";
      doc.head.append(style);
    }
    style.textContent = readOnly
      ? ""
      : `[data-admin-field], [data-editor-button], img[src^="/assets/"], [data-editor-slider-slot] { cursor: pointer !important; } .hero-slide.is-active, .solution-slide.is-active { pointer-events: auto !important; } [data-admin-field]:hover, [data-editor-button]:hover, img[src^="/assets/"]:hover, [data-editor-slider-slot]:hover { outline: 2px dashed #b7742a !important; outline-offset: 4px; border-radius: 3px; } [data-admin-field].admin-selected { outline: 3px solid #b7742a !important; outline-offset: 5px; border-radius: 3px; }`;
    doc.documentElement.dataset.adminPreview = "true";
    const click = (event) => {
      const element = event.target?.nodeType === 1 ? event.target : null;
      if (
        reorderSelectionRef.current ||
        element?.closest(".admin-drag-handle")
      ) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const button = element?.closest("[data-editor-button]");
      const target = element?.closest("[data-admin-field], [data-editor-id]");
      const image =
        element?.closest("img[src]") ||
        element
          ?.closest(".solution-image, .gallery-category-showcase .photo-tile")
          ?.querySelector(
            ".is-active[data-editor-slider-slot], .is-active [data-editor-slider-slot]",
          );
      if (button && !readOnly) {
        event.preventDefault();
        event.stopPropagation();
        setSelectedButton(button.dataset.editorButton);
        setSelectedId("");
        setSelectedImageId("");
        setSelectedSlider("");
      } else if (target && !readOnly) {
        event.preventDefault();
        event.stopPropagation();
        const id = target.dataset.adminField || target.dataset.editorId;
        if (!nodes.has(id)) {
          const direct = [...target.childNodes].find(
            (item) =>
              item.nodeType === Node.TEXT_NODE && normalize(item.nodeValue),
          );
          register(id, direct, target);
          nodesRef.current = nodes;
        }
        setSelectedId(id);
        setSelectedButton("");
        setSelectedImageId("");
        setSelectedSlider("");
        if (target.children.length === 0) {
          target.contentEditable = "plaintext-only";
          target.focus();
        }
      } else if (image && !readOnly) {
        const originalId = (
          image.dataset.adminOriginalSrc || image.getAttribute("src")
        )?.slice(8);
        const currentId = replacements[originalId] || originalId;
        if (image.dataset.editorSliderSlot) {
          event.preventDefault();
          event.stopPropagation();
          const card = image.closest(
            ".solution-card, .photo-tile, .hero-visual",
          );
          setSliderSlots(
            [
              ...(card?.querySelectorAll("[data-editor-slider-slot]") || []),
            ].map((item) => ({
              slot: item.dataset.editorSliderSlot,
              originalId: (
                item.dataset.editorSliderDefault ||
                item.dataset.adminOriginalSrc ||
                item.getAttribute("src")
              )?.slice(8),
            })),
          );
          setSelectedSlider(image.dataset.editorSliderSlot);
          setSelectedId("");
          setSelectedButton("");
          setSelectedImageId("");
        } else if (media.some((item) => item.id === currentId)) {
          event.preventDefault();
          event.stopPropagation();
          setSelectedImageId(originalId);
          setSelectedId("");
          setSelectedButton("");
          setSelectedSlider("");
        }
      } else if (element?.closest("a, button")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const input = (event) => {
      const element =
        event.target?.nodeType === 1
          ? event.target.closest("[data-admin-field]")
          : null;
      if (!element?.isContentEditable || readOnly) return;
      const id = element.dataset.adminField;
      const node = [...element.childNodes].find(
        (item) => item.nodeType === Node.TEXT_NODE,
      );
      if (node) nodes.set(id, [node]);
      onChange(id, element.textContent);
    };
    doc.addEventListener("click", click, true);
    doc.addEventListener("input", input, true);
    frameRef.current.__adminCleanup?.();
    frameRef.current.__adminCleanup = () => {
      doc.removeEventListener("click", click, true);
      doc.removeEventListener("input", input, true);
    };
    nodesRef.current = nodes;
    setFrameReady(true);
    for (const [id, entries] of nodes) {
      const field = fields.find((item) => item.id === id);
      const value = draftText[id] ?? savedText[id] ?? field?.defaultValue ?? "";
      for (const entry of entries)
        if (entry.nodeValue !== value) entry.nodeValue = value;
    }
  };
  annotateRef.current = annotate;

  useEffect(() => {
    for (const [id, nodes] of nodesRef.current) {
      const field = fields.find((item) => item.id === id);
      const value = draftText[id] ?? savedText[id] ?? field?.defaultValue ?? "";
      for (const node of nodes)
        if (node.isConnected && node.nodeValue !== value)
          node.nodeValue = value;
    }
  }, [draftText, savedText, fields]);

  useEffect(() => {
    const doc = frameRef.current?.contentDocument;
    doc
      ?.querySelectorAll(".admin-selected")
      .forEach((item) => item.classList.remove("admin-selected"));
    if (selectedId)
      doc?.querySelectorAll("[data-admin-field]").forEach((item) => {
        if (item.dataset.adminField === selectedId)
          item.classList.add("admin-selected");
      });
  }, [selectedId, frameReady]);

  useEffect(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    for (const element of doc.querySelectorAll("[data-editor-button]")) {
      const button = buttons[element.dataset.editorButton];
      if (!button) continue;
      const node = [...element.childNodes].find(
        (item) => item.nodeType === Node.TEXT_NODE,
      );
      if (node && node.nodeValue !== button.label)
        node.nodeValue = button.label;
      if (
        ["footer.zalo", "contact.zalo"].includes(
          element.dataset.editorButton,
        ) &&
        button.href
      )
        element.setAttribute("href", button.href);
    }
  }, [buttons, frameReady]);

  const syncImages = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    const lookup = new Map(media.map((item) => [item.id, item]));
    for (const image of doc.querySelectorAll("img[src]")) {
      const original =
        image.dataset.adminOriginalSrc || image.getAttribute("src");
      if (!original?.startsWith("/assets/")) continue;
      image.dataset.adminOriginalSrc = original;
      const slotTarget =
        image.dataset.editorSliderSlot &&
        sliderImages[image.dataset.editorSliderSlot]?.slice(8);
      const base =
        slotTarget ||
        image.dataset.editorSliderDefault?.slice(8) ||
        original.slice(8);
      const target = lookup.get(replacements[base] || base);
      const baseSrc = `/assets/${base}`;
      const next =
        target?.preview ||
        (target?.id.startsWith("upload-")
          ? `/api/admin/asset/${target.id}`
          : target?.src) ||
        (baseSrc.startsWith("/assets/upload-")
          ? `/api/admin/asset/${base}`
          : baseSrc);
      if (image.getAttribute("src") !== next) image.setAttribute("src", next);
    }
  };
  syncImagesRef.current = syncImages;
  useEffect(() => {
    syncImages();
  }, [replacements, sliderImages, media, frameReady]);

  const syncDesign = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.body) return;
    for (const [key, value] of Object.entries(themeStyle(theme)))
      doc.body.style.setProperty(key, value);
    let blockStyle = doc.getElementById("site-block-colors");
    if (!blockStyle) {
      blockStyle = doc.createElement("style");
      blockStyle.id = "site-block-colors";
      doc.head.append(blockStyle);
    }
    blockStyle.textContent = blockCss(theme?.blocks);
    const currentPage =
      page === "/"
        ? "home"
        : page === "/about/"
          ? "about"
          : page === "/services/"
            ? "services"
            : null;
    const main = doc.querySelector("main#top");
    if (main && currentPage) {
      const ids = sectionGroups[currentPage].map(([id]) => id);
      const order = resolvedOrder(ids, layout.sections[currentPage]);
      const current = [...main.children]
        .map((child) => child.dataset.layoutSection)
        .filter(Boolean);
      if (order.join("|") !== current.join("|")) {
        for (const id of order) {
          const element = [...main.children].find(
            (child) => child.dataset.layoutSection === id,
          );
          if (element) main.append(element);
        }
      }
    }
    for (const [group, definition] of Object.entries(itemGroups)) {
      for (const container of doc.querySelectorAll(
        `[data-layout-group="${group}"]`,
      )) {
        const order = resolvedOrder(definition.ids, layout.items[group]);
        const current = [...container.children]
          .map((child) => child.dataset.layoutItem)
          .filter(Boolean);
        if (order.join("|") !== current.join("|")) {
          for (const id of order) {
            const element = [...container.children].find(
              (child) => child.dataset.layoutItem === id,
            );
            if (element) container.append(element);
          }
        }
        [...container.children]
          .filter((child) => child.dataset.layoutItem)
          .forEach((element, index) => {
            const number = element.querySelector("[data-layout-number]");
            if (number)
              number.textContent = `${String(index + 1).padStart(2, "0")}${number.dataset.layoutNumberSuffix || ""}`;
          });
      }
    }
  };
  syncDesignRef.current = syncDesign;
  useEffect(() => {
    syncDesign();
  }, [theme, layout, page, frameReady]);

  useEffect(() => {
    let cleanup = () => {};
    const timer = window.setTimeout(() => {
      const doc = frameRef.current?.contentDocument;
      if (!doc?.body || readOnly || !onLayoutChange || !frameReady) return;
      const pageId =
        page === "/"
          ? "home"
          : page === "/about/"
            ? "about"
            : page === "/services/"
              ? "services"
              : null;
      const style = doc.createElement("style");
      style.id = "admin-reorder-style";
      style.textContent = `html[data-admin-reorder="true"] [data-layout-section],html[data-admin-reorder="true"] [data-layout-item]{position:relative!important}html[data-admin-reorder="true"] [data-layout-section]:hover{outline:1px dashed #b7742a88;outline-offset:-1px}html[data-admin-reorder="true"] [data-layout-item]:hover{outline:1px dashed #32749a88;outline-offset:-1px}html[data-admin-reorder="true"] [data-admin-drop-target]{outline:4px solid #b7742a!important;outline-offset:-4px}html[data-admin-reorder="true"] [data-admin-selected-source]{outline:4px solid #32749a!important;outline-offset:-4px}.admin-drag-handle{position:absolute!important;z-index:110!important;top:7px!important;right:7px!important;bottom:auto!important;left:auto!important;width:max-content!important;height:auto!important;display:inline-flex!important;align-items:center;gap:5px;padding:6px 9px;border:1px solid #fff;border-radius:7px;background:#342719!important;color:#fff!important;font:600 10px/1.3 Arial,sans-serif!important;letter-spacing:0!important;box-shadow:0 2px 10px #0005;cursor:grab!important;user-select:none}.admin-drag-handle:focus-visible{outline:3px solid #32749a!important;outline-offset:2px}.admin-drag-handle:active{cursor:grabbing!important}[data-layout-item]>.admin-drag-handle{background:#246384!important}`;
      doc.head.append(style);
      doc.documentElement.dataset.adminReorder = "true";
      const handles = [];
      const addHandle = (element, kind, id, group, label) => {
        const handle = doc.createElement("span");
        handle.className = "admin-drag-handle";
        handle.textContent = kind === "section" ? `⠿ Kéo khối · ${label}` : "⠿";
        handle.title = `Kéo ${kind === "section" ? "khối" : "mục"} ${label}`;
        handle.setAttribute("role", "button");
        handle.setAttribute("tabindex", "0");
        handle.setAttribute(
          "aria-label",
          `Kéo ${kind === "section" ? "khối" : "mục"} ${label}`,
        );
        handle.draggable = true;
        handle.dataset.kind = kind;
        handle.dataset.id = id;
        handle.dataset.group = group;
        element.prepend(handle);
        handles.push(handle);
      };
      if (pageId) {
        const labels = Object.fromEntries(sectionGroups[pageId]);
        const main = doc.querySelector("main#top");
        for (const element of main?.children || [])
          if (labels[element.dataset.layoutSection])
            addHandle(
              element,
              "section",
              element.dataset.layoutSection,
              pageId,
              labels[element.dataset.layoutSection],
            );
      }
      for (const [group, definition] of Object.entries(itemGroups)) {
        for (const container of doc.querySelectorAll(
          `[data-layout-group="${group}"]`,
        )) {
          for (const element of container.children) {
            const id = element.dataset.layoutItem;
            if (!id || !definition.ids.includes(id)) continue;
            const label =
              element
                .querySelector("h2,h3,strong,.photo-tile>span")
                ?.textContent?.trim()
                .slice(0, 45) || id;
            addHandle(element, "item", id, group, label);
          }
        }
      }
      let source = null;
      let target = null;
      let dragPoint = null;
      let scrollFrame = 0;
      const view = doc.defaultView;
      const stopAutoScroll = () => {
        dragPoint = null;
        if (scrollFrame) view.clearTimeout(scrollFrame);
        scrollFrame = 0;
      };
      const clearTarget = () => {
        target?.classList.remove("admin-drop-target");
        target = null;
      };
      const clearSource = () => {
        stopAutoScroll();
        source?.element.classList.remove("admin-selected-source");
        source = null;
        reorderSelectionRef.current = false;
        clearTarget();
      };
      const matchingTarget = (element) => {
        if (!source || !element) return null;
        const selector =
          source.kind === "section"
            ? "[data-layout-section]"
            : "[data-layout-item]";
        const candidate = element.closest(selector);
        if (!candidate || candidate === source.element) return null;
        if (source.kind === "section")
          return candidate.parentElement === source.element.parentElement
            ? candidate
            : null;
        return candidate.parentElement?.dataset.layoutGroup === source.group
          ? candidate
          : null;
      };
      const showTarget = (element) => {
        const destination = matchingTarget(element);
        if (destination === target) return destination;
        clearTarget();
        target = destination;
        target?.classList.add("admin-drop-target");
        return destination;
      };
      const scrollSpeed = () => {
        if (!dragPoint || !source) return 0;
        const frameRect = frameRef.current?.getBoundingClientRect();
        if (!frameRect) return 0;
        const footerTop =
          window.document
            .querySelector(".admin-publish-bar")
            ?.getBoundingClientRect().top ?? window.innerHeight;
        const top = Math.max(0, -frameRect.top);
        const bottom = Math.min(
          view.innerHeight,
          window.innerHeight - frameRect.top,
          footerTop - frameRect.top,
        );
        const edge = Math.min(130, Math.max(70, (bottom - top) * 0.18));
        if (
          bottom <= top ||
          dragPoint.y < top ||
          dragPoint.y > bottom ||
          dragPoint.x < 0 ||
          dragPoint.x > view.innerWidth
        )
          return 0;
        if (dragPoint.y < top + edge)
          return -Math.ceil(6 + (1 - (dragPoint.y - top) / edge) * 30);
        if (dragPoint.y > bottom - edge)
          return Math.ceil(6 + (1 - (bottom - dragPoint.y) / edge) * 30);
        return 0;
      };
      const autoScroll = () => {
        scrollFrame = 0;
        const speed = scrollSpeed();
        const scroller = doc.scrollingElement;
        if (!speed || !scroller) return;
        scroller.scrollTo({ top: scroller.scrollTop + speed, behavior: "instant" });
        showTarget(doc.elementFromPoint(dragPoint.x, dragPoint.y));
        scrollFrame = view.setTimeout(autoScroll, 30);
      };
      const select = (handle) => {
        clearSource();
        const element = handle.parentElement;
        source = {
          element,
          kind: handle.dataset.kind,
          id: handle.dataset.id,
          group: handle.dataset.group,
        };
        reorderSelectionRef.current = true;
        element.classList.add("admin-selected-source");
      };
      const move = (destination) => {
        if (!source || !destination) return;
        const isSection = source.kind === "section";
        const group = source.group;
        const ids = isSection
          ? sectionGroups[group]?.map(([id]) => id)
          : itemGroups[group]?.ids;
        if (!ids) return;
        const saved = isSection
          ? layoutRef.current?.sections?.[group]
          : layoutRef.current?.items?.[group];
        const order = resolvedOrder(ids, saved);
        const toId = isSection
          ? destination.dataset.layoutSection
          : destination.dataset.layoutItem;
        const from = order.indexOf(source.id),
          to = order.indexOf(toId);
        if (from < 0 || to < 0 || from === to) {
          clearSource();
          return;
        }
        order.splice(from, 1);
        order.splice(to, 0, source.id);
        const current = layoutRef.current || {};
        onLayoutChangeRef.current?.(
          isSection
            ? {
                ...current,
                sections: { ...(current.sections || {}), [group]: order },
              }
            : {
                ...current,
                items: { ...(current.items || {}), [group]: order },
              },
        );
        clearSource();
      };
      const onDragStart = (event) => {
        const handle = event.target?.closest?.(".admin-drag-handle");
        if (!handle) {
          event.preventDefault();
          return;
        }
        select(handle);
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData(
          "text/plain",
          `${handle.dataset.kind}:${handle.dataset.group}:${handle.dataset.id}`,
        );
      };
      const onDragOver = (event) => {
        if (!source) return;
        dragPoint = { x: event.clientX, y: event.clientY };
        const destination = showTarget(event.target);
        if (destination) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
        }
        if (!scrollFrame && scrollSpeed())
          scrollFrame = view.setTimeout(autoScroll, 30);
      };
      const onDrop = (event) => {
        const destination = matchingTarget(event.target);
        if (destination) {
          event.preventDefault();
          move(destination);
        } else clearSource();
      };
      const onOuterDragOver = (event) => {
        const rect = frameRef.current?.getBoundingClientRect();
        if (
          !rect ||
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          stopAutoScroll();
      };
      const onClick = (event) => {
        const handle = event.target?.closest?.(".admin-drag-handle");
        if (handle) {
          event.preventDefault();
          event.stopPropagation();
          if (source?.element === handle.parentElement) clearSource();
          else select(handle);
          return;
        }
        if (!source) return;
        const destination = matchingTarget(event.target);
        if (destination) {
          event.preventDefault();
          event.stopPropagation();
          move(destination);
        }
      };
      const onKeyDown = (event) => {
        if (event.key === "Escape") {
          clearSource();
          return;
        }
        const handle = event.target?.closest?.(".admin-drag-handle");
        if (!handle) return;
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          select(handle);
          return;
        }
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        select(handle);
        const element = handle.parentElement;
        const siblings = [...element.parentElement.children].filter((child) =>
          handle.dataset.kind === "section"
            ? child.dataset.layoutSection
            : child.dataset.layoutItem,
        );
        const next =
          siblings[
            siblings.indexOf(element) + (event.key === "ArrowUp" ? -1 : 1)
          ];
        if (next) move(next);
      };
      doc.addEventListener("dragstart", onDragStart, true);
      doc.addEventListener("dragover", onDragOver, true);
      doc.addEventListener("drop", onDrop, true);
      doc.addEventListener("dragend", clearSource, true);
      doc.addEventListener("click", onClick, true);
      doc.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("dragover", onOuterDragOver, true);
      cleanup = () => {
        clearSource();
        doc.removeEventListener("dragstart", onDragStart, true);
        doc.removeEventListener("dragover", onDragOver, true);
        doc.removeEventListener("drop", onDrop, true);
        doc.removeEventListener("dragend", clearSource, true);
        doc.removeEventListener("click", onClick, true);
        doc.removeEventListener("keydown", onKeyDown, true);
        window.removeEventListener("dragover", onOuterDragOver, true);
        handles.forEach((handle) => handle.remove());
        style.remove();
        delete doc.documentElement.dataset.adminReorder;
      };
    }, 100);
    return () => {
      window.clearTimeout(timer);
      cleanup();
    };
  }, [frameReady, page, readOnly, onLayoutChange]);

  const currentSliderSlot = sliderSlots.find(
    (item) => item.slot === selectedSlider,
  );
  const selectedImageItem = media.find(
    (item) => item.id === (replacements[selectedImageId] || selectedImageId),
  );
  const selectedImageIsLogo =
    selectedImageItem?.category === "Logo" || selectedImageId === "logo.png";
  const sliderImageId = (entry) =>
    replacements[sliderImages[entry.slot]?.slice(8) || entry.originalId] ||
    sliderImages[entry.slot]?.slice(8) ||
    replacements[entry.originalId] ||
    entry.originalId;
  const sliderItem =
    currentSliderSlot &&
    media.find((item) => item.id === sliderImageId(currentSliderSlot));
  const eligibleImages = media.filter(
    (item) =>
      !deletedIds.includes(item.id) &&
      item.category !== "Logo" &&
      item.category !== "Chứng chỉ – Chứng nhận",
  );
  const focusSliderSlot = (slot) => {
    setSelectedSlider(slot);
    const doc = frameRef.current?.contentDocument;
    const selected = [
      ...(doc?.querySelectorAll("[data-editor-slider-slot]") || []),
    ].find((item) => item.dataset.editorSliderSlot === slot);
    const card = selected?.closest(".solution-card, .photo-tile, .hero-visual");
    if (!card) return;
    for (const image of card.querySelectorAll("[data-editor-slider-slot]")) {
      const slide = image.closest(".solution-slide, .hero-slide") || image;
      slide.classList.toggle(
        "is-active",
        image.dataset.editorSliderSlot === slot,
      );
      slide.setAttribute(
        "aria-hidden",
        image.dataset.editorSliderSlot === slot ? "false" : "true",
      );
    }
    const index = sliderSlots.findIndex((item) => item.slot === slot);
    card
      .querySelectorAll(".hero-slide-dots button")
      .forEach((dot, dotIndex) => {
        dot.classList.toggle("is-active", dotIndex === index);
        dot.setAttribute("aria-pressed", String(dotIndex === index));
      });
    card
      .querySelectorAll(".solution-slide-progress i")
      .forEach((dot, dotIndex) =>
        dot.classList.toggle("is-active", dotIndex === index),
      );
  };

  return (
    <div className="admin-visual-editor">
      <div className="admin-visual-controls">
        <label>
          Trang đang xem
          <select
            value={page}
            onChange={(event) => {
              setFrameReady(false);
              setSelectedId("");
              setSelectedButton("");
              setSelectedImageId("");
              setSelectedSlider("");
              setPage(event.target.value);
            }}
          >
            {pages.map((item) => (
              <option value={item.path} key={item.path}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <div
          className="admin-device-controls"
          role="group"
          aria-label="Kích thước bản xem"
        >
          <button
            type="button"
            className={device === "desktop" ? "active" : ""}
            onClick={() => setDevice("desktop")}
          >
            Desktop
          </button>
          <button
            type="button"
            className={device === "mobile" ? "active" : ""}
            onClick={() => setDevice("mobile")}
          >
            Mobile
          </button>
        </div>
      </div>
      {!readOnly && onLayoutChange && (
        <p className="admin-reorder-hint">
          Kéo nhãn ⠿ trên khối hoặc thẻ để đổi chỗ ngay tại đây. Trên điện
          thoại, chạm nhãn rồi chạm khối đích. Chạm chữ hoặc ảnh để sửa như
          trước.
        </p>
      )}
      <div
        className={`admin-site-frame${device === "mobile" ? " is-mobile" : ""}`}
      >
        <iframe
          ref={frameRef}
          src={page}
          title={`Bản xem trực tiếp: ${pages.find((item) => item.path === page)?.label}`}
          onLoad={() => {
            const frame = frameRef.current;
            const doc = frame?.contentDocument;
            frame?.__adminHydrationObserver?.disconnect();
            if (!doc?.documentElement) return;
            const ready = () => {
              if (
                doc.documentElement.dataset.siteHydrated !== "true" ||
                frame.contentDocument !== doc
              )
                return;
              frame.__adminHydrationObserver?.disconnect();
              annotateRef.current();
              syncImagesRef.current();
              syncDesignRef.current();
            };
            if (doc.documentElement.dataset.siteHydrated === "true") ready();
            else {
              const observer = new MutationObserver(ready);
              frame.__adminHydrationObserver = observer;
              observer.observe(doc.documentElement, {
                attributes: true,
                attributeFilter: ["data-site-hydrated"],
              });
            }
          }}
        />
      </div>
      {!readOnly && selectedField && (
        <aside
          className="admin-inline-editor"
          aria-label="Sửa nội dung đã chọn"
        >
          <button
            type="button"
            className="admin-inline-close"
            onClick={() => setSelectedId("")}
            aria-label="Đóng ô sửa"
          >
            ×
          </button>
          <small>{selectedField.section}</small>
          <label>
            Nội dung
            <textarea
              rows={Math.min(
                8,
                Math.max(
                  3,
                  Math.ceil(
                    (
                      draftText[selectedId] ??
                      savedText[selectedId] ??
                      selectedField.defaultValue
                    ).length / 45,
                  ),
                ),
              )}
              value={
                draftText[selectedId] ??
                savedText[selectedId] ??
                selectedField.defaultValue
              }
              onChange={(event) => onChange(selectedId, event.target.value)}
            />
          </label>
          <button type="button" onClick={() => onChange(selectedId, undefined)}>
            Khôi phục nội dung gốc
          </button>
        </aside>
      )}
      {!readOnly && selectedButton && (
        <aside className="admin-inline-editor" aria-label="Thuộc tính nút">
          <button
            type="button"
            className="admin-inline-close"
            onClick={() => setSelectedButton("")}
            aria-label="Đóng ô sửa"
          >
            ×
          </button>
          <small>Chỉnh chữ trên nút</small>
          <label>
            Chữ trên nút
            <input
              value={buttons[selectedButton]?.label || ""}
              onChange={(event) =>
                onButtonChange(selectedButton, { label: event.target.value })
              }
            />
          </label>
          {["footer.zalo", "contact.zalo"].includes(selectedButton) && (
            <label>
              Liên kết Zalo
              <input
                type="url"
                value={buttons[selectedButton]?.href || ""}
                placeholder="https://zalo.me/..."
                onChange={(event) =>
                  onButtonChange(selectedButton, { href: event.target.value })
                }
              />
            </label>
          )}
        </aside>
      )}
      {!readOnly && selectedImageId && (
        <aside
          className="admin-inline-editor"
          aria-label={
            selectedImageIsLogo ? "Thay logo website" : "Thay ảnh trên trang"
          }
        >
          <button
            type="button"
            className="admin-inline-close"
            onClick={() => setSelectedImageId("")}
            aria-label="Đóng ô sửa"
          >
            ×
          </button>
          <small>
            {selectedImageIsLogo
              ? "Logo website"
              : selectedImageItem?.title || "Ảnh đang chọn"}
          </small>
          {!selectedImageIsLogo && (
            <ImageSelect
              key={selectedImageId}
              images={eligibleImages}
              value={replacements[selectedImageId] || ""}
              onChange={(id) => onImageChange?.(selectedImageId, id)}
            />
          )}
          <label className="admin-image-picker">
            {selectedImageIsLogo ? "Chọn logo mới" : "Chọn ảnh thay thế"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                if (event.target.files?.length)
                  onImageUpload?.(selectedImageId, event.target.files);
                event.target.value = "";
              }}
            />
          </label>
          {selectedImageIsLogo && (
            <p className="admin-image-replacement-note">
              Logo mới sẽ thay logo hiện tại khi lưu nháp.
            </p>
          )}
        </aside>
      )}
      {!readOnly && selectedSlider && currentSliderSlot && (
        <aside
          className="admin-inline-editor admin-slider-editor"
          aria-label="Thay ảnh trong slider"
        >
          <button
            type="button"
            className="admin-inline-close"
            onClick={() => setSelectedSlider("")}
            aria-label="Đóng ô sửa"
          >
            ×
          </button>
          <small>{sliderSlotLabel(selectedSlider)}</small>
          <div
            className="admin-slider-slots"
            role="group"
            aria-label="Các ảnh trong slider"
          >
            {sliderSlots.map((entry) => {
              const item = media.find(
                (candidate) => candidate.id === sliderImageId(entry),
              );
              return (
                <button
                  type="button"
                  key={entry.slot}
                  className={entry.slot === selectedSlider ? "active" : ""}
                  onClick={() => focusSliderSlot(entry.slot)}
                  aria-label={sliderSlotLabel(entry.slot)}
                >
                  <img
                    src={
                      item?.preview ||
                      (item?.id.startsWith("upload-")
                        ? `/api/admin/asset/${item.id}`
                        : item?.src) ||
                      `/assets/${entry.originalId}`
                    }
                    alt=""
                  />
                  <span>{entry.slot.split(".").at(-1)}</span>
                </button>
              );
            })}
          </div>
          <ImageSelect
            key={selectedSlider}
            images={eligibleImages}
            value={sliderImages[selectedSlider]?.slice(8) || ""}
            onChange={(id) =>
              onSliderChange(
                selectedSlider,
                id === currentSliderSlot.originalId ? "" : id,
              )
            }
          />
          <label className="admin-image-picker">
            Tải ảnh mới cho slide này
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                if (event.target.files?.length)
                  onSliderUpload?.(
                    selectedSlider,
                    sliderItem?.id || currentSliderSlot.originalId,
                    event.target.files,
                  );
                event.target.value = "";
              }}
            />
          </label>
          <p>
            Ảnh sẽ được cắt vừa khung khi hiển thị. Thay đổi chỉ áp dụng cho vị
            trí này.
          </p>
        </aside>
      )}
    </div>
  );
}
