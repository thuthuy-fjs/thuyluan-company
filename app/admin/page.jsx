"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { baseCertificates, company } from "../data";
import "../editor-fields";
import "../services-data";
import "../processing-data";
import { getEditableFields } from "../editor-content";
import { sliderSlotLabel } from "../slider-slots";
import bundledMedia from "../media-catalog.json";
import { imageCategories, normalizedCategory } from "../media-groups";
import VisualEditor from "./visual-editor";
import CertificateManager from "./certificate-manager";
import { prepareImage } from "./prepare-image";
import { imageUsage } from "../image-usage";
import { ColorEditor } from "./design-editor";
import { normalizeTheme } from "../site-customization";

const fields = getEditableFields();
const bundledMediaIds = new Set(bundledMedia.map((item) => item.id));
const availableState = (next) => {
  if (!["localhost", "127.0.0.1"].includes(window.location.hostname))
    return next;
  const available = (items) =>
    (items || []).filter(
      (item) => bundledMediaIds.has(item.id) || item.id.startsWith("upload-"),
    );
  return {
    ...next,
    media: available(next.media).map((item) => ({
      ...item,
      category: normalizedCategory(item),
    })),
    publishedMedia: available(next.publishedMedia).map((item) => ({
      ...item,
      category: normalizedCategory(item),
    })),
  };
};
const defaultButtons = {
  "home.hero.consult": { label: "Yêu cầu tư vấn" },
  "home.hero.services": { label: "Khám phá dịch vụ" },
  "footer.zalo": { label: "Trao đổi qua Zalo", href: company.zalo },
  "contact.zalo": { label: "Trao đổi trực tiếp qua Zalo", href: company.zalo },
};
const withButtons = (saved = {}) =>
  Object.fromEntries(
    Object.entries(defaultButtons).map(([id, value]) => [
      id,
      {
        label: saved[id]?.label || value.label,
        ...(["footer.zalo", "contact.zalo"].includes(id)
          ? { href: saved[id]?.href || value.href }
          : {}),
      },
    ]),
  );
const imageTarget = (mapping, id) => {
  const seen = new Set();
  let current = id;
  while (mapping[current] && !seen.has(current)) {
    seen.add(current);
    current = mapping[current].slice(8);
  }
  return current;
};
const mediaSrc = (item) =>
  item.preview ||
  (item.id.startsWith("upload-") ? `/api/admin/asset/${item.id}` : item.src);
const readJson = async (response) => {
  const isJson = response.headers
    .get("content-type")
    ?.includes("application/json");
  const data = isJson ? await response.json().catch(() => ({})) : {};
  if (response.status === 404 && !isJson) {
    const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    throw new Error(
      local
        ? "API quản trị không chạy với npm run dev. Hãy mở http://localhost:4173/admin/."
        : "API quản trị chưa hoạt động trên máy chủ này.",
    );
  }
  if (!response.ok) throw new Error(data.error || "Yêu cầu không thành công.");
  return data;
};

const api = (path, options) =>
  fetch(`/api/admin/${path}`, {
    credentials: "same-origin",
    cache: "no-store",
    ...options,
  }).then(readJson);
const asBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("Không đọc được ảnh."));
    reader.readAsDataURL(file);
  });
const draftKeys = [
  "text", "buttons", "theme", "layout", "sliders", "certificates",
  "mediaDraft", "replacements", "deletes", "uploads",
];
const sameDraft = (left, right) =>
  draftKeys.every((key) => left[key] === right[key]);
const changedLeaves = (before, after, path = "") => {
  if (before === after) return [];
  if (before && after && !Array.isArray(before) && !Array.isArray(after) && typeof before === "object" && typeof after === "object") {
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((key) =>
      changedLeaves(before[key], after[key], `${path}.${key}`),
    );
  }
  return [path];
};
const mergeableEdit = (before, after) => {
  const changed = draftKeys.filter((key) => before[key] !== after[key]);
  if (changed.length !== 1 || !["text", "buttons", "theme", "mediaDraft"].includes(changed[0])) return null;
  const leaves = changedLeaves(before[changed[0]], after[changed[0]]);
  return leaves.length === 1 ? `${changed[0]}${leaves[0]}` : null;
};

export default function AdminPage() {
  const uploadButtonRef = useRef(null);
  const uploadReturnRef = useRef(null);
  const uploadScrollRef = useRef(null);
  const uploadFileRef = useRef(null);
  const uploadPickerRef = useRef(null);
  const [phase, setPhase] = useState("loading");
  const [pin, setPin] = useState("");
  const [state, setState] = useState(null);
  const [textDraft, setTextDraft] = useState({});
  const [buttonsDraft, setButtonsDraft] = useState(withButtons());
  const [themeDraft, setThemeDraft] = useState({});
  const [layoutDraft, setLayoutDraft] = useState({ sections: {}, items: {} });
  const [sliderDraft, setSliderDraft] = useState({});
  const [certificateDraft, setCertificateDraft] = useState(baseCertificates);
  const [mediaDraft, setMediaDraft] = useState({});
  const [replacements, setReplacements] = useState({});
  const [deleteUsage, setDeleteUsage] = useState({});
  const [deletes, setDeletes] = useState([]);
  const [uploads, setUploads] = useState([]);
  const [tab, setTab] = useState("text");
  const [designView, setDesignView] = useState({ page: "/", nonce: 0 });
  const openDesignPage = (page) =>
    setDesignView((old) => ({ page, nonce: old.nonce + 1 }));
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("Suất ăn");
  const [uploadCategory, setUploadCategory] = useState("Khác");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [replaceImageId, setReplaceImageId] = useState("");
  const [pendingFiles, setPendingFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const historyRef = useRef({
    past: [],
    current: null,
    baseline: null,
    suspended: false,
    lastKey: null,
    lastTime: 0,
  });
  const previewUrlsRef = useRef(new Set());
  const [historyDepth, setHistoryDepth] = useState(0);
  const draftSnapshot = useMemo(
    () => ({
      text: textDraft,
      buttons: buttonsDraft,
      theme: themeDraft,
      layout: layoutDraft,
      sliders: sliderDraft,
      certificates: certificateDraft,
      mediaDraft,
      replacements,
      deletes,
      uploads,
    }),
    [
      textDraft,
      buttonsDraft,
      themeDraft,
      layoutDraft,
      sliderDraft,
      certificateDraft,
      mediaDraft,
      replacements,
      deletes,
      uploads,
    ],
  );
  const resetHistory = () => {
    historyRef.current = {
      past: [],
      current: null,
      baseline: null,
      suspended: false,
      lastKey: null,
      lastTime: 0,
    };
    setHistoryDepth(0);
  };
  const releaseAllPreviews = () => {
    for (const url of previewUrlsRef.current) URL.revokeObjectURL(url);
    previewUrlsRef.current.clear();
  };
  const releaseUnusedPreviews = () => {
    const history = historyRef.current;
    const used = new Set(
      [history.baseline, history.current, ...history.past].flatMap(
        (entry) => entry?.uploads?.map((item) => item.preview) || [],
      ),
    );
    for (const url of previewUrlsRef.current)
      if (!used.has(url)) {
        URL.revokeObjectURL(url);
        previewUrlsRef.current.delete(url);
      }
  };
  useEffect(() => {
    if (phase !== "ready" || !state || historyRef.current.suspended) return;
    const history = historyRef.current;
    if (!history.current) {
      history.current = draftSnapshot;
      history.baseline = draftSnapshot;
      return;
    }
    if (sameDraft(history.current, draftSnapshot)) return;
    const now = Date.now();
    const key = mergeableEdit(history.current, draftSnapshot);
    if (!key || key !== history.lastKey || now - history.lastTime > 800) {
      history.past.push(history.current);
      if (history.past.length > 100) history.past.shift();
    }
    history.current = draftSnapshot;
    history.lastKey = key;
    history.lastTime = now;
    setHistoryDepth(history.past.length);
    releaseUnusedPreviews();
  }, [draftSnapshot, phase, state]);
  useEffect(() => () => releaseAllPreviews(), []);
  const restoreDraft = (snapshot) => {
    const history = historyRef.current;
    history.current = snapshot;
    history.lastKey = null;
    history.lastTime = 0;
    setTextDraft(snapshot.text);
    setButtonsDraft(snapshot.buttons);
    setThemeDraft(snapshot.theme);
    setLayoutDraft(snapshot.layout);
    setSliderDraft(snapshot.sliders);
    setCertificateDraft(snapshot.certificates);
    setMediaDraft(snapshot.mediaDraft);
    setReplacements(snapshot.replacements);
    setDeletes(snapshot.deletes);
    setUploads(snapshot.uploads);
    setMessage("");
    releaseUnusedPreviews();
  };
  const undoDraft = () => {
    const history = historyRef.current;
    if (busy || !history.past.length) return;
    restoreDraft(history.past.pop());
    setHistoryDepth(history.past.length);
  };
  const restoreAllDraft = () => {
    const history = historyRef.current;
    if (
      busy ||
      !history.baseline ||
      sameDraft(history.current, history.baseline)
    )
      return;
    history.past.push(history.current);
    if (history.past.length > 100) history.past.shift();
    restoreDraft(history.baseline);
    setHistoryDepth(history.past.length);
    setMessage(
      "Đã khôi phục toàn bộ thay đổi chưa lưu về lần Lưu nháp gần nhất.",
    );
  };

  const load = async () => {
    let signedIn = false;
    try {
      const session = await api("session");
      if (!session.authenticated) {
        setPhase("login");
        return;
      }
      signedIn = true;
      const next = await api("state");
      releaseAllPreviews();
      resetHistory();
      setState(availableState(next));
      setTextDraft(next.content.text || {});
      setButtonsDraft(withButtons(next.content.buttons));
      setThemeDraft(normalizeTheme(next.content.theme));
      setLayoutDraft(next.content.layout || { sections: {}, items: {} });
      setSliderDraft(next.content.sliderImages || {});
      setCertificateDraft(next.content.certificates || baseCertificates);
      setPhase("ready");
    } catch (error) {
      setMessage(error.message);
      setPhase(signedIn ? "error" : "login");
    }
  };
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (uploadOpen) {
      uploadReturnRef.current = document.activeElement;
      uploadScrollRef.current = { left: window.scrollX, top: window.scrollY };
    }
  }, [uploadOpen]);
  useEffect(() => {
    if (!uploadOpen) return;
    uploadPickerRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !uploading) closeUploadDialog();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [uploadOpen, uploading]);

  const closeUploadDialog = () => {
    setUploadOpen(false);
    setReplaceImageId("");
    setPendingFiles([]);
    setUploadError("");
    const target = uploadReturnRef.current?.isConnected
      ? uploadReturnRef.current
      : uploadButtonRef.current;
    target?.focus({ preventScroll: true });
    const position = uploadScrollRef.current;
    if (position)
      requestAnimationFrame(() =>
        window.scrollTo({ ...position, behavior: "instant" }),
      );
  };

  const login = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await api("login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      setPin("");
      await load();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };
  const logout = async () => {
    await api("logout", { method: "POST" }).catch(() => {});
    releaseAllPreviews();
    resetHistory();
    setState(null);
    setPhase("login");
    setPin("");
  };

  const addFiles = async (
    fileList,
    replaceId = "",
    sliderSlot = "",
    category = uploadCategory,
    deleteOriginal = false,
    fromContent = false,
  ) => {
    setMessage("");
    const next = [];
    try {
      const effectiveReplaceId =
        category === "Logo" && !replaceId
          ? state?.media.find((item) => item.category === "Logo")?.id || ""
          : replaceId;
      const replaced = state?.media.find(
        (item) => item.id === effectiveReplaceId,
      );
      const isLogo = replaced?.category === "Logo" || category === "Logo";
      const removeOriginal = deleteOriginal || isLogo;
      const targetCategory = isLogo
        ? "Logo"
        : fromContent
          ? "Khác"
          : replaced?.category || category;
      const previousUploadId =
        removeOriginal &&
        uploads.some((item) => item.id === replacements[effectiveReplaceId])
          ? replacements[effectiveReplaceId]
          : "";
      if (removeOriginal && (!replaced || fileList.length !== 1))
        throw new Error("Hãy chọn một ảnh để thay tệp cũ.");
      if (
        uploads.length - Number(Boolean(previousUploadId)) + fileList.length >
        4
      )
        throw new Error("Mỗi lần xuất bản tối đa 4 ảnh mới.");
      for (const originalFile of [...fileList]) {
        const { file, width, height } = await prepareImage(
          originalFile,
          targetCategory,
        );
        next.push({
          id: `upload-${crypto.randomUUID()}.webp`,
          file,
          preview: URL.createObjectURL(file),
          width,
          height,
          category: targetCategory,
          title: originalFile.name.replace(/\.[^.]+$/, ""),
        });
      }
      next.forEach((item) => previewUrlsRef.current.add(item.preview));
      setUploads((items) => [
        ...items.filter((item) => item.id !== previousUploadId),
        ...next,
      ]);
      if (sliderSlot && next[0])
        setSliderDraft((items) => ({
          ...items,
          [sliderSlot]: `/assets/${next[0].id}`,
        }));
      else if (effectiveReplaceId && next[0]) {
        setReplacements((items) => ({
          ...items,
          [effectiveReplaceId]: next[0].id,
        }));
        if (removeOriginal) {
          setDeletes((items) =>
            items.includes(effectiveReplaceId)
              ? items
              : [...items, effectiveReplaceId],
          );
          if (isLogo) {
            setFilterCategory(targetCategory);
            setSearch("");
          }
        }
      } else {
        setFilterCategory(targetCategory);
        setSearch("");
        setTab("media");
      }
      return next;
    } catch (error) {
      next.forEach((item) => URL.revokeObjectURL(item.preview));
      setMessage(error.message);
      setUploadError(error.message);
      return false;
    }
  };
  const removeUpload = (id) => {
    const replacedOldIds = Object.keys(replacements).filter(
      (oldId) => replacements[oldId] === id,
    );
    setUploads((items) => items.filter((item) => item.id !== id));
    setReplacements((old) =>
      Object.fromEntries(
        Object.entries(old).filter(([, target]) => target !== id),
      ),
    );
    setDeletes((items) =>
      items.filter((oldId) => !replacedOldIds.includes(oldId)),
    );
    setSliderDraft((old) => {
      const next = { ...old };
      for (const [slot, target] of Object.entries(next))
        if (target === `/assets/${id}`) {
          if (state?.content.sliderImages?.[slot])
            next[slot] = state.content.sliderImages[slot];
          else delete next[slot];
        }
      return next;
    });
  };
  const updateUpload = (id, patch) => {
    setUploads((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };
  const addCertificate = async ({ title, files }) => {
    if (!title || !files.length) {
      setMessage("Điền tên chứng nhận và chọn ít nhất một trang.");
      return false;
    }
    const added = await addFiles(files, "", "", "Chứng chỉ – Chứng nhận");
    if (!added) return false;
    setCertificateDraft((items) => [
      {
        id: `certificate-${crypto.randomUUID()}`,
        title,
        category: title,
        pages: added.map((item, index) => ({
          title:
            files[index].name.replace(/\.[^.]+$/, "").slice(0, 120) ||
            `Trang ${index + 1}`,
          image: `/assets/${item.id}`,
        })),
      },
      ...items,
    ]);
    return true;
  };
  const addCertificatePages = async (certificateId, files) => {
    const certificate = certificateDraft.find(
      (item) => item.id === certificateId,
    );
    if (!certificate || certificate.pages.length + files.length > 12) {
      setMessage("Mỗi chứng nhận có tối đa 12 trang.");
      return;
    }
    const added = await addFiles(files, "", "", "Chứng chỉ – Chứng nhận");
    if (!added) return;
    setCertificateDraft((items) =>
      items.map((item) =>
        item.id === certificateId
          ? {
              ...item,
              pages: [
                ...item.pages,
                ...added.map((image, index) => ({
                  title:
                    files[index].name.replace(/\.[^.]+$/, "").slice(0, 120) ||
                    `Trang ${item.pages.length + index + 1}`,
                  image: `/assets/${image.id}`,
                })),
              ],
            }
          : item,
      ),
    );
  };
  const replaceCertificatePage = async (certificateId, pageIndex, file) => {
    const certificate = certificateDraft.find(
      (item) => item.id === certificateId,
    );
    const oldId = certificate?.pages[pageIndex]?.image.slice(8);
    if (!oldId) return;
    let nextId;
    const pending = uploads.find((item) => item.id === oldId);
    if (pending) {
      try {
        const prepared = await prepareImage(file, "Chứng chỉ – Chứng nhận");
        const preview = URL.createObjectURL(prepared.file);
        previewUrlsRef.current.add(preview);
        setUploads((items) =>
          items.map((item) =>
            item.id === oldId
              ? {
                  ...item,
                  ...prepared,
                  preview,
                  title: file.name.replace(/\.[^.]+$/, ""),
                }
              : item,
          ),
        );
        nextId = oldId;
      } catch (error) {
        setMessage(error.message);
        return;
      }
    } else {
      const added = await addFiles(
        [file],
        oldId,
        "",
        "Chứng chỉ – Chứng nhận",
        true,
      );
      if (!added) return;
      nextId = added[0].id;
    }
    setCertificateDraft((items) =>
      items.map((item) =>
        item.id === certificateId
          ? {
              ...item,
              pages: item.pages.map((page, index) =>
                index === pageIndex
                  ? { ...page, image: `/assets/${nextId}` }
                  : page,
              ),
            }
          : item,
      ),
    );
  };
  const removeCertificate = (certificateId) => {
    const certificate = certificateDraft.find(
      (item) => item.id === certificateId,
    );
    if (!certificate) return;
    const remainingImages = new Set(
      certificateDraft
        .filter((item) => item.id !== certificateId)
        .flatMap((item) => item.pages.map((page) => page.image)),
    );
    for (const page of certificate.pages)
      if (
        !remainingImages.has(page.image) &&
        uploads.some((item) => item.id === page.image.slice(8))
      )
        removeUpload(page.image.slice(8));
    setCertificateDraft((items) =>
      items.filter((item) => item.id !== certificateId),
    );
  };
  const updateText = (id, value) =>
    setTextDraft((old) => {
      const next = { ...old };
      if (value !== undefined) next[id] = value;
      else if (state?.content.text?.[id] !== undefined)
        next[id] = state.content.text[id];
      else delete next[id];
      return next;
    });
  const media = useMemo(
    () => [...uploads, ...(state?.media || [])],
    [state, uploads],
  );
  const previewReplacements = useMemo(() => {
    const published = state?.publishedContent?.images || {};
    const draft = state?.content?.images || {};
    const next = {};
    for (const id of new Set([
      ...Object.keys(published),
      ...Object.keys(draft),
    ])) {
      const from = imageTarget(published, id);
      const to = imageTarget(draft, id);
      if (from !== to) next[from] = to;
    }
    const combined = { ...next, ...replacements };
    for (const id of Object.keys(combined)) {
      const seen = new Set();
      let current = id;
      while (combined[current] && !seen.has(current)) {
        seen.add(current);
        current = combined[current];
      }
      if (!seen.has(current)) combined[id] = current;
    }
    return combined;
  }, [state, replacements]);
  const uploadImageFromContent = (id, files) => {
    const current = media.find(
      (item) => item.id === (previewReplacements[id] || id),
    );
    const logoId = state?.media.find((item) => item.category === "Logo")?.id;
    if (
      logoId &&
      (current?.category === "Logo" || id === logoId || id === "logo.png")
    ) {
      return addFiles(files, logoId, "", "Logo", true, true);
    }
    return addFiles(files, id, "", "Khác", false, true);
  };
  const toggleDelete = (id) => {
    if (deletes.includes(id)) {
      setDeletes((items) => items.filter((item) => item !== id));
      setReplacements((old) => {
        const next = { ...old };
        delete next[id];
        return next;
      });
      return;
    }
    if (Object.values(replacements).includes(id)) {
      setMessage(
        "Ảnh này đang được chọn làm ảnh thay thế. Hãy đổi lựa chọn đó trước khi xóa.",
      );
      return;
    }
    if (!replacements[id]) {
      const uses = imageUsage(id, {
        ...state.content,
        images: {
          ...state.content.images,
          ...Object.fromEntries(
            Object.entries(replacements).map(([key, value]) => [
              key,
              `/assets/${value}`,
            ]),
          ),
        },
        sliderImages: sliderDraft,
        certificates: certificateDraft,
      });
      if (uses.length) {
        setDeleteUsage((items) => ({ ...items, [id]: uses }));
        return;
      }
    }
    setDeletes((items) => [...items, id]);
    setMessage("");
  };
  const mediaMatches = media.filter(
    (item) =>
      !(
        uploads.some((upload) => upload.id === item.id) &&
        Object.values(replacements).includes(item.id)
      ) &&
      item.category !== "Chứng chỉ – Chứng nhận" &&
      (filterCategory === "Tất cả" ||
        (mediaDraft[item.id]?.category ?? item.category) === filterCategory) &&
      `${item.id} ${item.title || ""} ${item.category}`
        .toLocaleLowerCase("vi")
        .includes(search.toLocaleLowerCase("vi")),
  );
  const changedText = fields.filter(
    (field) =>
      (textDraft[field.id] ?? field.defaultValue) !==
      (state?.content.text?.[field.id] ?? field.defaultValue),
  );
  const changedButtons = Object.keys(defaultButtons).filter(
    (id) =>
      JSON.stringify(buttonsDraft[id]) !==
      JSON.stringify(withButtons(state?.content.buttons)[id]),
  );
  const changedTheme =
    JSON.stringify(themeDraft) !==
    JSON.stringify(normalizeTheme(state?.content.theme));
  const changedLayout =
    JSON.stringify(layoutDraft) !==
    JSON.stringify(state?.content.layout || { sections: {}, items: {} });
  const changedSlides = [
    ...new Set([
      ...Object.keys(sliderDraft),
      ...Object.keys(state?.content.sliderImages || {}),
    ]),
  ].filter((slot) => sliderDraft[slot] !== state?.content.sliderImages?.[slot]);
  const previewText = fields.filter(
    (field) =>
      (textDraft[field.id] ?? field.defaultValue) !==
      (state?.publishedContent?.text?.[field.id] ?? field.defaultValue),
  );
  const previewButtons = Object.keys(defaultButtons).filter(
    (id) =>
      JSON.stringify(buttonsDraft[id]) !==
      JSON.stringify(withButtons(state?.publishedContent?.buttons)[id]),
  );
  const previewSlides = [
    ...new Set([
      ...Object.keys(sliderDraft),
      ...Object.keys(state?.publishedContent?.sliderImages || {}),
    ]),
  ].filter(
    (slot) =>
      sliderDraft[slot] !== state?.publishedContent?.sliderImages?.[slot],
  );
  const publishedIds = new Set(
    (state?.publishedMedia || []).map((item) => item.id),
  );
  const savedNewImages = (state?.media || []).filter(
    (item) => !publishedIds.has(item.id),
  );
  const savedDeletedIds = new Set(
    (state?.publishedMedia || [])
      .filter(
        (item) => !(state?.media || []).some((draft) => draft.id === item.id),
      )
      .map((item) => item.id),
  );
  const previewImageIds = [
    ...new Set([
      ...savedDeletedIds,
      ...deletes,
      ...Object.keys(previewReplacements),
    ]),
  ];
  const changedCertificates =
    JSON.stringify(certificateDraft) !==
    JSON.stringify(state?.content.certificates || baseCertificates);
  const changes =
    changedText.length +
    changedButtons.length +
    changedSlides.length +
    Number(changedCertificates) +
    Number(changedTheme) +
    Number(changedLayout) +
    uploads.length +
    deletes.length +
    Object.keys(replacements).length +
    Object.keys(mediaDraft).length;

  const writeDraft = async () => {
    const fileData = await Promise.all(
      uploads.map(async (item) => ({
        id: item.id,
        base64: await asBase64(item.file),
        width: item.width,
        height: item.height,
        category: item.category,
        title: item.title,
      })),
    );
    const result = await api("draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseHead: state.head,
        basePublishedHead: state.publishedHead,
        text: textDraft,
        buttons: buttonsDraft,
        theme: themeDraft,
        layout: layoutDraft,
        sliderImages: sliderDraft,
        certificates: certificateDraft.map((item) => ({
          ...item,
          category: item.title,
        })),
        mediaUpdates: mediaDraft,
        replacements,
        deletes,
        uploads: fileData,
      }),
    });
    const next = await api("state");
    releaseAllPreviews();
    resetHistory();
    setUploads([]);
    setDeletes([]);
    setReplacements({});
    setDeleteUsage({});
    setMediaDraft({});
    setState(availableState(next));
    setTextDraft(next.content.text || {});
    setButtonsDraft(withButtons(next.content.buttons));
    setThemeDraft(normalizeTheme(next.content.theme));
    setLayoutDraft(next.content.layout || { sections: {}, items: {} });
    setSliderDraft(next.content.sliderImages || {});
    setCertificateDraft(next.content.certificates || baseCertificates);
    return { result, next };
  };
  const saveDraft = async () => {
    setBusy(true);
    setMessage("");
    try {
      const { result } = await writeDraft();
      setMessage(
        `Đã lưu bản nháp ${result.draftCommit.slice(0, 8)}. Website công khai chưa thay đổi.`,
      );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };
  const publishDraft = async () => {
    setBusy(true);
    setMessage("");
    try {
      // Unsaved edits are saved to the draft branch first, then published together.
      const heads = changes ? (await writeDraft()).next : state;
      await api("publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draftHead: heads.draftHead,
          publishedHead: heads.publishedHead,
        }),
      });
      const next = await api("state");
      releaseAllPreviews();
      resetHistory();
      setState(availableState(next));
      setTextDraft(next.content.text || {});
      setButtonsDraft(withButtons(next.content.buttons));
      setThemeDraft(normalizeTheme(next.content.theme));
      setLayoutDraft(next.content.layout || { sections: {}, items: {} });
      setSliderDraft(next.content.sliderImages || {});
      setCertificateDraft(next.content.certificates || baseCertificates);
      setMessage("Website sẽ cập nhật sau khi build và triển khai xong.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  if (phase === "loading")
    return (
      <main className="admin-shell admin-center">
        Đang kiểm tra quyền truy cập…
      </main>
    );
  if (phase === "error")
    return (
      <main className="admin-shell admin-center">
        <div className="admin-login">
          <span className="admin-kicker">THÚY LUÂN · QUẢN TRỊ</span>
          <h1>Chưa tải được dữ liệu</h1>
          <p className="admin-error" role="alert">
            {message}
          </p>
          <button type="button" onClick={load}>
            Thử lại
          </button>
          <button type="button" onClick={logout}>
            Đăng xuất
          </button>
        </div>
      </main>
    );
  if (phase === "login")
    return (
      <main className="admin-shell admin-center">
        <form className="admin-login" onSubmit={login}>
          <a href="/">← Về website</a>
          <span className="admin-kicker">THÚY LUÂN · QUẢN TRỊ</span>
          <h1>Nhập mã PIN</h1>
          <p>Đăng nhập để chỉnh sửa nội dung và hình ảnh website.</p>
          <label htmlFor="admin-pin">Mã PIN quản trị</label>
          <input
            id="admin-pin"
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            required
          />
          {message && (
            <p className="admin-error" role="alert">
              {message}
            </p>
          )}
          <button type="submit" disabled={busy}>
            {busy ? "Đang kiểm tra…" : "Đăng nhập"}
          </button>
        </form>
      </main>
    );
  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <div>
          <span className="admin-kicker">THÚY LUÂN · QUẢN TRỊ</span>
          <h1>Chỉnh sửa website</h1>
        </div>
        <div className="admin-top-actions">
          <a href="/" target="_blank" rel="noopener noreferrer">
            Xem website ↗
          </a>
          <button type="button" onClick={logout}>
            Đăng xuất
          </button>
        </div>
      </header>
      <div className="admin-toolbar">
        <nav aria-label="Mục quản trị">
          <button
            className={tab === "text" ? "active" : ""}
            onClick={() => setTab("text")}
          >
            Nội dung
          </button>
          <button
            className={tab === "media" ? "active" : ""}
            onClick={() => setTab("media")}
          >
            Hình ảnh
          </button>
          <button
            className={tab === "colors" ? "active" : ""}
            onClick={() => setTab("colors")}
          >
            Màu sắc
          </button>
          <button
            className={tab === "preview" ? "active" : ""}
            onClick={() => setTab("preview")}
          >
            Xem trước
            {changes
              ? ` (${changes})`
              : state.hasUnpublishedDraft
                ? " (nháp)"
                : ""}
          </button>
        </nav>
        {tab === "media" && (
          <input
            type="search"
            placeholder="Tìm nội dung hoặc ảnh…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        )}
      </div>
      {message && (
        <div
          className={
            message.startsWith("Đã lưu") ||
            message === "Website sẽ cập nhật sau khi build và triển khai xong."
              ? "admin-notice"
              : "admin-error"
          }
          role="status"
        >
          {message}
        </div>
      )}
      {tab === "text" && (
        <VisualEditor
          fields={fields}
          savedText={state.content.text || {}}
          publishedText={state.publishedContent?.text || {}}
          draftText={textDraft}
          onChange={updateText}
          buttons={buttonsDraft}
          onButtonChange={(id, patch) =>
            setButtonsDraft((old) => ({
              ...old,
              [id]: { ...old[id], ...patch },
            }))
          }
          onImageChange={(id, target) =>
            setReplacements((old) => {
              const next = { ...old };
              if (target && target !== id) next[id] = target;
              else delete next[id];
              return next;
            })
          }
          onImageUpload={uploadImageFromContent}
          onSliderUpload={(slot, id, files) =>
            addFiles(files, id, slot, "Khác", false, true)
          }
          onSliderChange={(slot, id) =>
            setSliderDraft((old) => {
              const next = { ...old };
              if (id) next[slot] = `/assets/${id}`;
              else delete next[slot];
              return next;
            })
          }
          sliderImages={sliderDraft}
          replacements={previewReplacements}
          media={media}
          deletedIds={deletes}
          theme={themeDraft}
          layout={layoutDraft}
          onLayoutChange={setLayoutDraft}
        />
      )}
      {tab === "colors" && (
        <>
          <ColorEditor theme={themeDraft} onChange={setThemeDraft} onSelectBlock={openDesignPage} />
          <VisualEditor
            key={`colors-${designView.nonce}`}
            initialPage={designView.page}
            fields={fields}
            savedText={state.content.text || {}}
            publishedText={state.publishedContent?.text || {}}
            draftText={textDraft}
            buttons={buttonsDraft}
            sliderImages={sliderDraft}
            replacements={previewReplacements}
            media={media}
            theme={themeDraft}
            layout={layoutDraft}
            readOnly
          />
        </>
      )}
      {tab === "media" && (
        <div className="admin-media-panel">
          <div className="admin-media-toolbar">
            {filterCategory !== "Chứng chỉ – Chứng nhận" && (
              <button
                ref={uploadButtonRef}
                className="admin-upload"
                type="button"
                onClick={() => {
                  setReplaceImageId("");
                  setUploadCategory("Suất ăn");
                  setPendingFiles([]);
                  setUploadError("");
                  setMessage("");
                  setUploadOpen(true);
                }}
              >
                + Thêm ảnh
              </button>
            )}
            <label>
              Lọc nhóm ảnh
              <select
                value={filterCategory}
                onChange={(event) => setFilterCategory(event.target.value)}
              >
                <option>Tất cả</option>
                {imageCategories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="admin-help">
            Logo luôn có một ảnh, tải logo mới sẽ thay và xóa tệp cũ.
            <br />
            Ảnh trong nhóm Không gian bếp, Giao nhận, Phục vụ, Hoạt động tập thể
            sẽ xuất hiện ở trang Hình ảnh thực tế sau khi xuất bản.
          </p>
          {(filterCategory === "Chứng chỉ – Chứng nhận" ||
            filterCategory === "Tất cả") && (
            <CertificateManager
              certificates={certificateDraft}
              media={media}
              search={search}
              onChange={setCertificateDraft}
              onAdd={addCertificate}
              onReplacePage={replaceCertificatePage}
              onAddPages={addCertificatePages}
              onRemove={removeCertificate}
            />
          )}
          <div className="admin-media-grid">
            {mediaMatches.map((item) => {
              const uploaded = uploads.some((entry) => entry.id === item.id);
              const draft = mediaDraft[item.id] || {};
              const replacement = media.find(
                (entry) => entry.id === replacements[item.id],
              );
              const preview = replacement || item;
              return (
                <article
                  data-media-id={item.id}
                  className={`admin-media-card${deletes.includes(item.id) && !replacement ? " is-deleted" : ""}`}
                  key={item.id}
                >
                  <img
                    src={mediaSrc(preview)}
                    alt={item.title || item.id}
                    loading="lazy"
                  />
                  <div className="admin-media-fields">
                    <small>
                      {preview.width} × {preview.height}
                    </small>
                    <label>
                      Tên ảnh
                      <input
                        value={
                          replacement
                            ? (mediaDraft[replacement.id]?.title ??
                              replacement.title ??
                              replacement.id)
                            : uploaded
                              ? item.title
                              : (draft.title ?? item.title ?? item.id)
                        }
                        onChange={(event) => {
                          const target = replacement || item;
                          if (uploads.some((entry) => entry.id === target.id))
                            updateUpload(target.id, {
                              title: event.target.value,
                            });
                          else
                            setMediaDraft((old) => ({
                              ...old,
                              [target.id]: {
                                ...old[target.id],
                                title: event.target.value,
                              },
                            }));
                        }}
                      />
                    </label>
                    <label>
                      Nhóm ảnh
                      <select
                        value={
                          uploaded
                            ? item.category
                            : (draft.category ?? item.category)
                        }
                        disabled={item.category === "Logo"}
                        onChange={(event) => {
                          if (uploaded)
                            updateUpload(item.id, {
                              category: event.target.value,
                            });
                          else
                            setMediaDraft((old) => ({
                              ...old,
                              [item.id]: {
                                ...old[item.id],
                                category: event.target.value,
                              },
                            }));
                        }}
                      >
                        {imageCategories
                          .filter(
                            (value) =>
                              value !== "Chứng chỉ – Chứng nhận" &&
                              (value !== "Logo" || item.category === "Logo"),
                          )
                          .map((value) => (
                            <option key={value}>{value}</option>
                          ))}
                      </select>
                    </label>
                    {uploaded ? (
                      <button
                        type="button"
                        onClick={() => removeUpload(item.id)}
                      >
                        Bỏ ảnh mới
                      </button>
                    ) : (
                      <>
                        {deleteUsage[item.id] && !replacements[item.id] && (
                          <div className="admin-delete-usage">
                            <p>Ảnh đang được dùng tại:</p>
                            <ul>
                              {deleteUsage[item.id].map((location) => (
                                <li key={location}>{location}</li>
                              ))}
                            </ul>
                            <p>
                              Chọn ảnh thay thế bên dưới hoặc bấm “Thay tệp ảnh”
                              để tải ảnh khác.
                            </p>
                            <label>
                              Ảnh thay thế
                              <select
                                aria-label="Ảnh thay thế"
                                value=""
                                onChange={(event) => {
                                  if (!event.target.value) return;
                                  setReplacements((old) => ({
                                    ...old,
                                    [item.id]: event.target.value,
                                  }));
                                  setDeletes((old) =>
                                    old.includes(item.id)
                                      ? old
                                      : [...old, item.id],
                                  );
                                  setDeleteUsage((old) => {
                                    const next = { ...old };
                                    delete next[item.id];
                                    return next;
                                  });
                                }}
                              >
                                <option value="">Chọn ảnh thay thế</option>
                                {media
                                  .filter(
                                    (candidate) =>
                                      candidate.id !== item.id &&
                                      !deletes.includes(candidate.id) &&
                                      !candidate.protected,
                                  )
                                  .map((candidate) => (
                                    <option
                                      key={candidate.id}
                                      value={candidate.id}
                                    >
                                      {candidate.title || candidate.id}
                                    </option>
                                  ))}
                              </select>
                            </label>
                          </div>
                        )}
                        {replacements[item.id]?.startsWith("upload-") &&
                          deletes.includes(item.id) && (
                            <p className="admin-replacement-note">
                              Đang thay bằng ảnh mới trong bản nháp.
                            </p>
                          )}
                        <button
                          type="button"
                          onClick={() => {
                            setReplaceImageId(item.id);
                            setUploadCategory(draft.category || item.category);
                            setPendingFiles([]);
                            setUploadError("");
                            setMessage("");
                            setUploadOpen(true);
                          }}
                        >
                          Thay tệp ảnh
                        </button>
                        {replacements[item.id]?.startsWith("upload-") &&
                        deletes.includes(item.id) ? (
                          <button
                            type="button"
                            onClick={() => removeUpload(replacements[item.id])}
                          >
                            Hoàn tác thay ảnh
                          </button>
                        ) : (
                          item.category !== "Logo" && (
                            <label className="admin-check">
                              <input
                                type="checkbox"
                                checked={deletes.includes(item.id)}
                                onChange={() => toggleDelete(item.id)}
                              />{" "}
                              Xóa ảnh này trong bản nháp
                            </label>
                          )
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {!mediaMatches.length &&
            filterCategory !== "Chứng chỉ – Chứng nhận" && (
              <p>Không tìm thấy ảnh.</p>
            )}
        </div>
      )}
      {uploadOpen && (
        <div
          className="admin-upload-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !uploading)
              closeUploadDialog();
          }}
        >
          <section
            className="admin-upload-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-upload-title"
          >
            <button
              className="admin-upload-close"
              type="button"
              onClick={closeUploadDialog}
              disabled={uploading}
              aria-label="Đóng popup ảnh"
            >
              ×
            </button>
            <h2 id="admin-upload-title">
              {replaceImageId ? "Thay tệp ảnh" : "Thêm ảnh"}
            </h2>
            {replaceImageId ? (
              <p>
                {uploadCategory === "Logo"
                  ? "Logo mới sẽ thay logo hiện tại; tệp cũ được xóa khi xuất bản."
                  : "Mọi vị trí dùng ảnh này sẽ chuyển sang tệp mới khi lưu nháp; tệp cũ được xóa khi xuất bản."}
              </p>
            ) : (
              <p>
                {uploadCategory === "Logo"
                  ? "Chọn một ảnh để thay logo hiện tại."
                  : `Chọn tối đa ${Math.max(0, 4 - uploads.length)} ảnh PNG, JPG hoặc WebP, mỗi ảnh tối đa 4 MB.`}
              </p>
            )}
            {replaceImageId && (
              <div className="admin-upload-current">
                <img
                  src={mediaSrc(
                    media.find((item) => item.id === replaceImageId),
                  )}
                  alt="Ảnh hiện tại"
                />
                <span>
                  Ảnh hiện tại
                  <br />
                  <strong>
                    {mediaDraft[replaceImageId]?.title ||
                      media.find((item) => item.id === replaceImageId)?.title ||
                      replaceImageId}
                  </strong>
                </span>
              </div>
            )}
            <button
              ref={uploadPickerRef}
              className="admin-upload-picker"
              type="button"
              onClick={() => uploadFileRef.current?.click()}
            >
              Chọn ảnh để tải lên
            </button>
            <input
              ref={uploadFileRef}
              className="admin-upload-file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple={!replaceImageId && uploadCategory !== "Logo"}
              onChange={(event) => {
                setPendingFiles([...event.target.files]);
                setUploadError("");
              }}
            />
            {pendingFiles.length > 0 && (
              <div className="admin-upload-files">
                <strong>Đã chọn {pendingFiles.length} ảnh</strong>
                <ul>
                  {pendingFiles.map((file, index) => (
                    <li key={`${file.name}-${index}`}>{file.name}</li>
                  ))}
                </ul>
              </div>
            )}
            {!replaceImageId && (
              <label className="admin-upload-category">
                Nhóm ảnh
                <select
                  value={uploadCategory}
                  onChange={(event) => setUploadCategory(event.target.value)}
                >
                  {imageCategories
                    .filter((category) => category !== "Chứng chỉ – Chứng nhận")
                    .map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                </select>
              </label>
            )}
            {uploadError && (
              <p className="admin-error" role="alert">
                {uploadError}
              </p>
            )}
            <div className="admin-upload-actions">
              <button
                type="button"
                onClick={closeUploadDialog}
                disabled={uploading}
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!pendingFiles.length || uploading}
                onClick={async () => {
                  setUploading(true);
                  const added = await addFiles(
                    pendingFiles,
                    replaceImageId,
                    "",
                    uploadCategory,
                    Boolean(replaceImageId),
                  );
                  setUploading(false);
                  if (added) closeUploadDialog();
                }}
              >
                {uploading
                  ? "Đang tải…"
                  : replaceImageId || uploadCategory === "Logo"
                    ? "Thay trong bản nháp"
                    : "Thêm vào bản nháp"}
              </button>
            </div>
          </section>
        </div>
      )}
      {tab === "preview" && (
        <div className="admin-preview">
          <h2>Bản xem trước</h2>
          <p>
            Thay đổi đang sửa chỉ nằm trên trình duyệt. Bấm Lưu nháp để giữ lại,
            hoặc Xuất bản để lưu và đưa lên website ngay.
          </p>
          <VisualEditor
            fields={fields}
            savedText={state.content.text || {}}
            publishedText={state.publishedContent?.text || {}}
            draftText={textDraft}
            onChange={updateText}
            buttons={buttonsDraft}
            sliderImages={sliderDraft}
            replacements={previewReplacements}
            media={media}
            theme={themeDraft}
            layout={layoutDraft}
            readOnly
          />
          <h3>Màu sắc và bố cục</h3>
          <p>
            {changedTheme ? "Bảng màu đã chỉnh sửa. " : ""}
            {changedLayout
              ? "Thứ tự khối hoặc mục đã chỉnh sửa."
              : "Không có thay đổi bố cục mới."}
          </p>
          <h3>Nút ({previewButtons.length})</h3>
          {previewButtons.map((id) => (
            <div className="admin-preview-row" key={id}>
              <small>
                Nút{" "}
                {id === "contact.zalo"
                  ? "Zalo tại Liên hệ"
                  : id === "footer.zalo"
                    ? "Trao đổi qua Zalo"
                    : id === "home.hero.consult"
                      ? "Yêu cầu tư vấn"
                      : "Khám phá dịch vụ"}
              </small>
              <p>{buttonsDraft[id].label}</p>
            </div>
          ))}
          <h3>Văn bản ({previewText.length})</h3>
          {previewText.map((field) => (
            <div className="admin-preview-row" key={field.id}>
              <small>{field.section}</small>
              <p>{textDraft[field.id] ?? field.defaultValue}</p>
            </div>
          ))}
          <h3>Ảnh trong slider ({previewSlides.length})</h3>
          {previewSlides.map((slot) => {
            const item = media.find(
              (entry) => entry.id === sliderDraft[slot]?.slice(8),
            );
            return (
              <div className="admin-preview-row" key={slot}>
                <small>{sliderSlotLabel(slot)}</small>
                <p>{item?.title || "Ảnh gốc"}</p>
                {item && (
                  <div className="admin-preview-images">
                    <img
                      src={mediaSrc(item)}
                      alt={item.title || "Ảnh trong slider"}
                    />
                  </div>
                )}
              </div>
            );
          })}
          <h3>
            Chứng chỉ – Chứng nhận{" "}
            {changedCertificates ? "(đã chỉnh sửa)" : "(không đổi)"}
          </h3>
          {changedCertificates &&
            certificateDraft.map((certificate) => (
              <div className="admin-preview-row" key={certificate.id}>
                <p>
                  {certificate.title} · {certificate.pages.length} trang
                </p>
              </div>
            ))}
          <h3>Ảnh mới ({savedNewImages.length + uploads.length})</h3>
          <div className="admin-preview-images">
            {[...savedNewImages, ...uploads].map((item) => (
              <figure key={item.id}>
                <img src={mediaSrc(item)} alt={item.title} />
                <figcaption>{item.title}</figcaption>
              </figure>
            ))}
          </div>
          <h3>Thay hoặc xóa ảnh ({previewImageIds.length})</h3>
          {previewImageIds.map((id) => {
            const old =
              (state.publishedMedia || []).find((item) => item.id === id) ||
              media.find((item) => item.id === id);
            const next = media.find(
              (item) => item.id === previewReplacements[id],
            );
            const deleted = savedDeletedIds.has(id) || deletes.includes(id);
            return (
              <div className="admin-preview-row" key={id}>
                <small>{old?.title || "Ảnh"}</small>
                <p>
                  {deleted ? "Xóa" : "Thay"} →{" "}
                  {next?.title || "Chưa chọn ảnh thay thế"}
                </p>
                <div className="admin-preview-images">
                  {old && <img src={mediaSrc(old)} alt="Ảnh cũ" />}
                  {next && <img src={mediaSrc(next)} alt="Ảnh thay thế" />}
                </div>
              </div>
            );
          })}
          <h3>Thông tin ảnh ({Object.keys(mediaDraft).length})</h3>
          {Object.entries(mediaDraft).map(([id, values]) => (
            <div className="admin-preview-row" key={id}>
              <small>Thông tin ảnh</small>
              <p>
                {values.title ||
                  media.find((item) => item.id === id)?.title ||
                  "Ảnh"}{" "}
                ·{" "}
                {values.category ||
                  media.find((item) => item.id === id)?.category}
              </p>
            </div>
          ))}
        </div>
      )}
      <footer className="admin-publish-bar">
        <span>
          {changes
            ? `${changes} thay đổi chưa lưu`
            : state.hasUnpublishedDraft
              ? "Đã lưu nháp · Chưa xuất bản"
              : "Draft và Published đã đồng bộ"}
        </span>
        <div className="admin-publish-actions">
          <button
            type="button"
            className="admin-undo-button"
            onClick={undoDraft}
            disabled={busy || !historyDepth}
          >
            ↶ Hoàn tác bước trước
          </button>
          <button
            type="button"
            className="admin-reset-button"
            onClick={restoreAllDraft}
            disabled={busy || !changes}
          >
            Khôi phục tất cả
          </button>
          <button type="button" onClick={saveDraft} disabled={busy || !changes}>
            {busy ? "Đang xử lý…" : "Lưu nháp"}
          </button>
          <button
            type="button"
            onClick={publishDraft}
            disabled={busy || (!changes && !state.hasUnpublishedDraft)}
          >
            {busy ? "Đang xử lý…" : "Xuất bản"}
          </button>
        </div>
      </footer>
    </main>
  );
}
