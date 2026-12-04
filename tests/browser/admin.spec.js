import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function selectSliderImage(page, value) {
  const trigger = page.getByRole("combobox", {
    name: "Chọn ảnh có sẵn",
    exact: true,
  });
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
  await page.locator(`[role="option"][data-image-value="${value}"]`).click();
}

const content = JSON.parse(
  await readFile(new URL("../../app/editor-content.json", import.meta.url)),
);
const media = JSON.parse(
  await readFile(new URL("../../app/media-catalog.json", import.meta.url)),
);
const missingMedia = {
  id: "missing-demo.webp",
  src: "/assets/missing-demo.webp",
  category: "Suất ăn",
  width: 960,
  height: 720,
};

test("footer content and Zalo link can be edited and restored", async ({
  page,
}) => {
  let saved;
  let currentContent = structuredClone(content);
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        publishedHead: "head123",
        content: currentContent,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    currentContent = {
      ...currentContent,
      text: saved.text,
      buttons: saved.buttons,
    };
    return route.fulfill({ json: { draftCommit: "draft123456" } });
  });
  await page.goto("/admin/");
  const frame = page.frameLocator('iframe[title^="Bản xem trực tiếp"]');
  const ids = [
    "footer.heading1",
    "footer.heading2",
    "footer.tagline1",
    "footer.tagline2",
    "company.phoneDisplay",
    "company.email",
    "company.legalName",
    "company.address",
    "footer.taxId",
  ];
  for (const id of ids) {
    const field = frame.locator(`footer [data-editor-id="${id}"]`);
    await field.click();
    await page.locator(".admin-inline-editor textarea").fill(`Nội dung ${id}`);
    await expect(field).toHaveText(`Nội dung ${id}`);
    await page.getByRole("button", { name: "Đóng ô sửa", exact: true }).click();
  }
  const zalo = frame.locator('[data-editor-button="footer.zalo"]');
  await zalo.click();
  await page.getByLabel("Liên kết Zalo").fill("https://zalo.me/0912345678");
  await expect(zalo).toHaveAttribute("href", "https://zalo.me/0912345678");
  await page.getByRole("button", { name: "Lưu nháp", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Đã lưu bản nháp");
  expect(saved.buttons["footer.zalo"].href).toBe("https://zalo.me/0912345678");
  await page.reload();
  await expect(zalo).toHaveAttribute("href", "https://zalo.me/0912345678");
  for (const id of ids)
    await expect(frame.locator(`footer [data-editor-id="${id}"]`)).toHaveText(
      `Nội dung ${id}`,
    );
  await page.getByLabel("Trang đang xem").selectOption("/contacts/");
  await frame
    .locator('.contact-details [data-editor-id="company.phoneDisplay"]')
    .click();
  await page.locator(".admin-inline-editor textarea").fill("0901 234 567");
  await page.getByRole("button", { name: "Đóng ô sửa", exact: true }).click();
  const contactZalo = frame.locator('[data-editor-button="contact.zalo"]');
  await contactZalo.click();
  await page.getByLabel("Liên kết Zalo").fill("https://zalo.me/0901234567");
  await expect(contactZalo).toHaveAttribute(
    "href",
    "https://zalo.me/0901234567",
  );
  await page.getByRole("button", { name: "Lưu nháp", exact: true }).click();
  await expect
    .poll(() => saved.buttons["contact.zalo"].href)
    .toBe("https://zalo.me/0901234567");
  await page.reload();
  await page.getByLabel("Trang đang xem").selectOption("/contacts/");
  await expect(contactZalo).toHaveAttribute(
    "href",
    "https://zalo.me/0901234567",
  );
  await expect(
    frame.locator('.contact-details [data-editor-id="company.phoneDisplay"]'),
  ).toHaveText("0901 234 567");
});

test("regular image editor offers searchable existing images above upload", async ({
  page,
}) => {
  let saved;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        publishedHead: "head123",
        content,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    return route.fulfill({ json: { draftCommit: "draft123456" } });
  });
  await page.goto("/admin/");
  await page
    .getByLabel("Trang đang xem")
    .selectOption("/menus/industrial-meal-03/");
  const image = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator(".meal-detail-photo img");
  const original = await image.getAttribute("src");
  await image.click();
  const picker = page.getByRole("combobox", {
    name: "Chọn ảnh có sẵn",
    exact: true,
  });
  await expect(picker).toBeVisible();
  const upload = page.locator(".admin-image-picker");
  expect((await picker.boundingBox()).y).toBeLessThan(
    (await upload.boundingBox()).y,
  );
  await selectSliderImage(page, "meal-01.webp");
  await expect(image).toHaveAttribute("src", "/assets/meal-01.webp");
  await image.click();
  await selectSliderImage(page, "");
  await expect(image).toHaveAttribute("src", original);
  await selectSliderImage(page, "meal-01.webp");
  await page.getByRole("button", { name: "Lưu nháp", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Đã lưu bản nháp");
  expect(saved.replacements[original.slice(8)]).toBe("meal-01.webp");
});

test("highlighted headings and descriptions across public pages can be edited and restored", async ({
  page,
}) => {
  test.setTimeout(60000);
  let currentContent = structuredClone(content);
  let saved;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: saved ? "draft123456" : "head123",
        publishedHead: "head123",
        draftHead: saved ? "draft123456" : null,
        content: currentContent,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    currentContent = { ...currentContent, text: saved.text };
    return route.fulfill({ json: { draftCommit: "draft123456" } });
  });
  const cases = [
    [
      "/",
      [
        "home.process.heading1",
        "home.process.heading2",
        "home.gallery.heading1",
        "home.gallery.heading2",
        "home.meals.description",
        "home.documents.heading1",
        "home.documents.heading2",
        "home.documents.description",
      ],
    ],
    ["/services/", ["solutions.hero.line1", "solutions.hero.line2"]],
    [
      "/menus/",
      ["menus.hero.line1", "menus.hero.line2", "menus.intro.description"],
    ],
    [
      "/contacts/",
      ["contact.hero.line1", "contact.hero.line2", "contact.intro.description"],
    ],
    [
      "/news/",
      ["news.hero.line1", "news.hero.line2", "news.intro.description"],
    ],
    [
      "/about/",
      [
        "about.organization.eyebrow",
        "about.organization.heading1",
        "about.organization.heading2",
        "about.organization.description",
        "about.values.heading",
        "about.values.description",
        "about.kitchen.eyebrow",
        "about.kitchen.heading1",
        "about.kitchen.heading2",
        "about.kitchen.description",
        ...[1, 2, 3, 4, 5].flatMap((step) =>
          ["number", "title", "description"].map(
            (key) => `about.kitchen.step${step}.${key}`,
          ),
        ),
      ],
    ],
  ];
  await page.goto("/admin/");
  const frame = page.frameLocator('iframe[title^="Bản xem trực tiếp"]');
  for (const [path, ids] of cases) {
    await page.getByLabel("Trang đang xem").selectOption(path);
    for (const id of ids) {
      const field = frame.locator(`[data-editor-id="${id}"]`);
      await field.click();
      await page
        .locator(".admin-inline-editor textarea")
        .fill(`Nội dung mới ${id}`);
      await expect(field).toHaveText(`Nội dung mới ${id}`);
      await page
        .getByRole("button", { name: "Đóng ô sửa", exact: true })
        .click();
    }
  }
  await page.getByRole("button", { name: "Lưu nháp", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Đã lưu bản nháp");
  await page.reload();
  for (const [path, ids] of cases) {
    await page.getByLabel("Trang đang xem").selectOption(path);
    for (const id of ids) {
      expect(saved.text[id]).toBe(`Nội dung mới ${id}`);
      await expect(frame.locator(`[data-editor-id="${id}"]`)).toHaveText(
        `Nội dung mới ${id}`,
      );
    }
  }
});

test("deletion only requires a manual replacement for images used outside the gallery", async ({
  page,
}) => {
  let saved;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        publishedHead: "head123",
        content,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    return route.fulfill({ json: { draftCommit: "draft123456" } });
  });
  await page.goto("/admin/");
  await page.getByRole("button", { name: "Hình ảnh", exact: true }).click();
  await page.getByLabel("Lọc nhóm ảnh").selectOption("Phục vụ");
  const library = page.locator('[data-media-id="gallery-phuc-vu-01.webp"]');
  await library.getByRole("checkbox").check();
  await expect(library.getByRole("checkbox")).toBeChecked();
  await expect(library.locator(".admin-delete-usage")).toHaveCount(0);
  await page.getByLabel("Lọc nhóm ảnh").selectOption("Khác");
  const used = page.locator('[data-media-id="solution-factory-05.jpg"]');
  await used.getByRole("checkbox").click();
  await expect(used.getByRole("checkbox")).not.toBeChecked();
  await expect(used.locator(".admin-delete-usage")).toContainText("Trang chủ");
  await used
    .getByLabel("Ảnh thay thế", { exact: true })
    .selectOption("solution-factory-04.jpg");
  await expect(used.getByRole("checkbox")).toBeChecked();
  await expect(used.locator("img")).toHaveAttribute(
    "src",
    "/assets/solution-factory-04.jpg",
  );
  await page.getByRole("button", { name: "Lưu nháp", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Đã lưu bản nháp");
  expect(saved.deletes).toEqual(
    expect.arrayContaining([
      "gallery-phuc-vu-01.webp",
      "solution-factory-05.jpg",
    ]),
  );
  expect(saved.replacements).toEqual({
    "solution-factory-05.jpg": "solution-factory-04.jpg",
  });
});

test("replacing a media image preserves scroll and updates the original card", async ({
  page,
}) => {
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        publishedHead: "head123",
        content,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.goto("/admin/");
  await page.getByRole("button", { name: "Hình ảnh", exact: true }).click();
  await page.getByLabel("Lọc nhóm ảnh").selectOption("Khác");
  const card = page.locator('[data-media-id="solution-factory-05.jpg"]');
  const originalSrc = await card.locator("img").getAttribute("src");
  const count = await page.locator(".admin-media-card").count();
  await card
    .getByRole("button", { name: "Thay tệp ảnh", exact: true })
    .scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await card.getByRole("button", { name: "Thay tệp ảnh", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Thay tệp ảnh",
    exact: true,
  });
  await dialog
    .locator("input[type=file]")
    .setInputFiles({
      name: "replacement.png",
      mimeType: "image/png",
      buffer: await readFile(
        new URL("../../public/assets/zalo.png", import.meta.url),
      ),
    });
  await dialog.getByRole("button", { name: "Thay trong bản nháp" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card.locator("img")).toHaveAttribute("src", /^blob:/);
  await expect(card.getByLabel("Tên ảnh")).toHaveValue("replacement");
  await expect(
    page.getByRole("button", { name: "Bỏ ảnh mới", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".admin-media-card")).toHaveCount(count);
  await expect(page.getByLabel("Lọc nhóm ảnh")).toHaveValue("Khác");
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - before),
    )
    .toBeLessThan(3);
  await card.getByRole("button", { name: "Hoàn tác thay ảnh" }).click();
  await expect(card.locator("img")).toHaveAttribute("src", originalSrc);
});

test("admin edits statistics on home and about and restores the saved draft", async ({
  page,
}) => {
  let currentContent = structuredClone(content);
  let saved;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: saved ? "draft123456" : "head123",
        publishedHead: "head123",
        draftHead: saved ? "draft123456" : null,
        hasUnpublishedDraft: Boolean(saved),
        content: currentContent,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    currentContent = { ...currentContent, text: saved.text };
    return route.fulfill({ json: { ok: true, draftCommit: "draft123456" } });
  });
  await page.goto("/admin/");
  const frame = page.frameLocator('iframe[title^="Bản xem trực tiếp"]');
  for (const [path, prefix, values] of [
    [
      "/",
      "home",
      { foundedYear: "2020", menuCount: "35+", serviceArea: "Toàn quốc" },
    ],
    [
      "/about/",
      "about",
      { foundedYear: "2018", menuCount: "40", serviceArea: "Miền Trung" },
    ],
  ]) {
    await page.getByLabel("Trang đang xem").selectOption(path);
    for (const [key, value] of Object.entries(values)) {
      const field = frame.locator(`[data-editor-id="${prefix}.facts.${key}"]`);
      await expect(field).toHaveAttribute(
        "data-admin-field",
        `${prefix}.facts.${key}`,
      );
      await field.click();
      await page.locator(".admin-inline-editor textarea").fill(value);
      await expect(field).toHaveText(value);
    }
  }
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp draft123/)).toBeVisible();
  expect(saved.text).toMatchObject({
    "home.facts.foundedYear": "2020",
    "home.facts.menuCount": "35+",
    "home.facts.serviceArea": "Toàn quốc",
    "about.facts.foundedYear": "2018",
    "about.facts.menuCount": "40",
    "about.facts.serviceArea": "Miền Trung",
  });
  await page.reload();
  await expect(
    frame.locator('[data-editor-id="home.facts.foundedYear"]'),
  ).toHaveText("2020");
  await expect(frame.locator(".intro-facts strong").nth(0)).toHaveText("2020↗");
  await expect(frame.locator(".intro-facts strong").nth(1)).toHaveText("35+");
  await page.getByLabel("Trang đang xem").selectOption("/about/");
  await expect(
    frame.locator('[data-editor-id="about.facts.foundedYear"]'),
  ).toHaveText("2018");
  await expect(
    frame.locator('[data-editor-id="about.facts.menuCount"]'),
  ).toHaveText("40");
  await expect(
    frame.locator('[data-editor-id="about.facts.serviceArea"]'),
  ).toHaveText("Miền Trung");
  await frame.locator(".processing-step summary").first().press("Enter");
  for (const id of [
    "about.mission",
    "about.vision",
    "about.hero.line1",
    "about.hero.line2",
    "about.processing.text.heading1",
    "about.processing.groups.zone-1.title",
    "about.processing.groups.zone-1.steps.01.title",
    "about.processing.groups.zone-1.steps.01.highlights.0",
    "about.processing.groups.zone-1.steps.01.actions.0",
  ]) {
    const field = frame.locator(`[data-editor-id="${id}"]`);
    await field.click();
    await expect(page.locator(".admin-inline-editor small")).toHaveText(
      id.startsWith("about.processing") ? "Quy trình chế biến" : "Giới thiệu",
    );
    await page
      .locator(".admin-inline-editor textarea")
      .fill(`Nội dung mới ${id}`);
    await expect(field).toHaveText(`Nội dung mới ${id}`);
  }
  await page.getByRole("button", { name: "Lưu nháp", exact: true }).click();
  await expect
    .poll(() => saved.text["about.mission"])
    .toBe("Nội dung mới about.mission");
  await page.reload();
  await page.getByLabel("Trang đang xem").selectOption("/about/");
  await expect(frame.locator('[data-editor-id="about.mission"]')).toHaveText(
    "Nội dung mới about.mission",
  );
  await expect(frame.locator('[data-editor-id="about.vision"]')).toHaveText(
    "Nội dung mới about.vision",
  );
  await expect(frame.locator('[data-editor-id="about.hero.line1"]')).toHaveText(
    "Nội dung mới about.hero.line1",
  );
  await expect(
    frame.locator(
      '[data-editor-id="about.processing.groups.zone-1.steps.01.title"]',
    ),
  ).toHaveText("Nội dung mới about.processing.groups.zone-1.steps.01.title");
  expect(saved.text["about.processing.groups.zone-1.steps.01.actions.0"]).toBe(
    "Nội dung mới about.processing.groups.zone-1.steps.01.actions.0",
  );
});

test("admin edits the live page, saves a draft, then publishes", async ({
  page,
}) => {
  let authenticated = false;
  let saved;
  let draftHead = null;
  let publishedHead = "abc123";
  let currentContent = content;
  let publishedContent = content;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated } }),
  );
  await page.route("**/api/admin/login", async (route) => {
    expect(route.request().postDataJSON().pin).toBe("1234567890");
    authenticated = true;
    await route.fulfill({ json: { ok: true } });
  });
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: draftHead || publishedHead,
        draftHead,
        publishedHead,
        hasUnpublishedDraft: Boolean(draftHead && draftHead !== publishedHead),
        content: currentContent,
        publishedContent,
        media: [...media, missingMedia],
        publishedMedia: [...media, missingMedia],
      },
    }),
  );
  await page.route("**/api/admin/draft", async (route) => {
    saved = route.request().postDataJSON();
    draftHead = "draft123456";
    currentContent = {
      ...content,
      text: saved.text,
      theme: saved.theme,
      layout: saved.layout,
      sliderImages: saved.sliderImages,
      certificates: saved.certificates,
    };
    await route.fulfill({ json: { ok: true, draftCommit: draftHead } });
  });
  await page.route("**/api/admin/publish", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      draftHead,
      publishedHead,
    });
    publishedHead = "publish123456";
    draftHead = publishedHead;
    publishedContent = currentContent;
    await route.fulfill({
      json: { ok: true, commit: publishedHead, draftReset: true },
    });
  });

  await page.goto("/admin/");
  await expect(
    page.getByRole("heading", { name: "Nhập mã PIN" }),
  ).toBeVisible();
  await page.getByLabel("Mã PIN quản trị").fill("1234567890");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(
    page.getByRole("heading", { name: "Chỉnh sửa website" }),
  ).toBeVisible();

  const officeTitle = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator('.solution-card[data-solution="van-phong"] h3');
  await officeTitle.click();
  await expect(page.locator(".admin-inline-editor textarea")).toHaveValue(
    "Suất ăn văn phòng",
  );
  await expect(page.locator(".admin-inline-editor")).not.toContainText(
    "home.solutions.office.title",
  );
  await page
    .locator(".admin-inline-editor textarea")
    .fill("Suất ăn văn phòng mới");
  await expect(officeTitle).toHaveText("Suất ăn văn phòng mới");
  await page.getByLabel("Trang đang xem").selectOption("/services/");
  const serviceTitle = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator("#van-phong h2");
  await expect(serviceTitle).toHaveText("Suất ăn văn phòng");
  await serviceTitle.click();
  await expect(page.locator(".admin-inline-editor textarea")).toHaveValue(
    "Suất ăn văn phòng",
  );
  await page.getByLabel("Trang đang xem").selectOption("/");
  await expect(officeTitle).toHaveText("Suất ăn văn phòng mới");
  await officeTitle.click();
  await page.getByRole("button", { name: "Khôi phục nội dung gốc" }).click();
  const liveHero = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator('[data-admin-field="home.hero.line1"]');
  await expect(liveHero).toBeVisible();
  await liveHero.click();
  await liveHero.fill("Bữa ăn mới mỗi ngày");
  await expect(liveHero).toHaveText("Bữa ăn mới mỗi ngày");
  await expect(page.locator(".admin-inline-editor textarea")).toHaveValue(
    "Bữa ăn mới mỗi ngày",
  );
  await page.getByRole("button", { name: "Mobile" }).click();
  expect(
    (await page.locator(".admin-site-frame").boundingBox()).width,
  ).toBeLessThan(500);
  await page.getByRole("button", { name: "Desktop" }).click();
  await expect(page.getByRole("button", { name: "Màu sắc" })).toBeVisible();
  const consult = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator('[data-editor-button="home.hero.consult"]');
  await consult.click();
  await expect(page.getByLabel("Liên kết")).toHaveCount(0);
  await page.getByLabel("Chữ trên nút").fill("Tư vấn ngay");
  await expect(consult).toContainText("Tư vấn ngay");
  await expect(consult).toHaveAttribute("href", "/contacts/");
  const heroImage = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator(".hero-slide.is-active img");
  await heroImage.click();
  await expect(page.locator(".admin-slider-slots button")).toHaveCount(3);
  await page
    .getByRole("button", { name: "Ảnh đầu trang · ảnh 2", exact: true })
    .click();
  await selectSliderImage(page, "meal-01.webp");
  await expect(
    page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('[data-editor-slider-slot="home.hero.banner.2"]'),
  ).toHaveAttribute("src", "/assets/meal-01.webp");
  await expect(
    page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('[data-editor-slider-slot="home.hero.banner.1"]'),
  ).toHaveAttribute("src", "/assets/home-menu-30-days.jpg");
  await selectSliderImage(page, "");
  await page
    .getByRole("button", { name: "Ảnh đầu trang · ảnh 1", exact: true })
    .click();
  await page.locator(".admin-image-picker input[type=file]").setInputFiles({
    name: "replacement.png",
    mimeType: "image/png",
    buffer: await readFile(
      new URL("../../public/assets/zalo.png", import.meta.url),
    ),
  });
  await expect(
    page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('.hero-slide img[src^="blob:"]'),
  ).toHaveCount(1);
  const factorySlider = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator('.solution-card[data-solution="nha-may"] .solution-image');
  await factorySlider.click();
  await expect(
    page.getByRole("complementary", { name: "Thay ảnh trong slider" }),
  ).toBeVisible();
  await expect(page.locator(".admin-slider-slots button")).toHaveCount(5);
  const imageSelect = page.getByRole("combobox", {
    name: "Chọn ảnh có sẵn",
    exact: true,
  });
  await expect(page.getByLabel("Tìm ảnh theo tên")).toHaveCount(0);
  await imageSelect.click();
  await expect(
    page.locator('[role="option"][data-image-value="meal-01.webp"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('[role="option"][data-image-value="logo.png"]'),
  ).toHaveCount(0);
  await expect(
    page.locator(
      '[role="option"][data-image-value="business-registration-2026.webp"]',
    ),
  ).toHaveCount(0);
  await page.getByLabel("Tìm ảnh theo tên").fill("MEAL-01.WEBP");
  await page
    .locator('[role="option"][data-image-value="meal-01.webp"]')
    .click();
  await expect(imageSelect).toHaveAttribute("aria-expanded", "false");
  await expect(
    page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('[data-editor-slider-slot="home.solutions.factory.1"]'),
  ).toHaveAttribute("src", "/assets/meal-01.webp");
  await imageSelect.click();
  await page.getByLabel("Tìm ảnh theo tên").fill("khong-co-anh-nay");
  await expect(
    page.getByText("Không tìm thấy ảnh phù hợp với tên đã nhập."),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(imageSelect).toHaveAttribute("aria-expanded", "false");
  await selectSliderImage(page, "");
  await page.getByRole("button", { name: "Suất ăn nhà máy · ảnh 2" }).click();
  await page.locator(".admin-slider-editor input[type=file]").setInputFiles({
    name: "factory-slide.png",
    mimeType: "image/png",
    buffer: await readFile(
      new URL("../../public/assets/zalo.png", import.meta.url),
    ),
  });
  await expect(
    page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('[data-editor-slider-slot="home.solutions.factory.2"]'),
  ).toHaveAttribute("src", /^blob:/);
  const gallerySlider = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator(".gallery-category-showcase .photo-tile:first-child");
  await gallerySlider.click();
  await expect(page.locator(".admin-slider-slots button")).toHaveCount(5);
  const currentGalleryId = (
    await page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('[data-editor-slider-slot="home.gallery.service.1"]')
      .getAttribute("src")
  ).slice(8);
  const galleryReplacement = "gallery-01.webp";
  expect(galleryReplacement).toBeTruthy();
  await selectSliderImage(page, galleryReplacement);
  await expect(
    page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('[data-editor-slider-slot="home.gallery.service.1"]'),
  ).toHaveAttribute("src", `/assets/${galleryReplacement}`);
  await selectSliderImage(page, "");
  await expect(
    page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('[data-editor-slider-slot="home.gallery.service.1"]'),
  ).toHaveAttribute("src", `/assets/${currentGalleryId}`);
  await selectSliderImage(page, galleryReplacement);
  await page.getByRole("button", { name: "Hình ảnh" }).click();
  await expect(page.getByLabel("Lọc nhóm ảnh")).toHaveValue("Suất ăn");
  await expect(page.getByText("missing-demo.webp")).toHaveCount(0);
  await expect(page.getByText("Thay ảnh đang hiển thị bằng")).toHaveCount(0);
  await page.getByLabel("Lọc nhóm ảnh").selectOption("Phục vụ");
  await page
    .getByPlaceholder("Tìm nội dung hoặc ảnh…")
    .fill("gallery-phuc-vu-01.webp");
  await page.getByText("Xóa ảnh này trong bản nháp").click();
  await page.getByRole("button", { name: "+ Thêm ảnh" }).click();
  const uploadDialog = page.getByRole("dialog", { name: "Thêm ảnh" });
  await expect(uploadDialog).toBeVisible();
  await uploadDialog.locator("input[type=file]").setInputFiles({
    name: "new-photo.png",
    mimeType: "image/png",
    buffer: await readFile(
      new URL("../../public/assets/zalo.png", import.meta.url),
    ),
  });
  await uploadDialog.getByLabel("Nhóm ảnh").selectOption("Không gian bếp");
  await uploadDialog.getByRole("button", { name: "Thêm vào bản nháp" }).click();
  await expect(uploadDialog).toHaveCount(0);
  await expect(page.getByLabel("Lọc nhóm ảnh")).toHaveValue("Không gian bếp");
  await expect(
    page.locator(".admin-media-card").first().getByLabel("Tên ảnh"),
  ).toHaveValue("new-photo");
  await page.getByLabel("Lọc nhóm ảnh").selectOption("Chứng chỉ – Chứng nhận");
  await expect(page.locator(".admin-certificate-item")).toHaveCount(10);
  await page
    .locator(".admin-certificate-item")
    .first()
    .locator("summary")
    .click();
  await page
    .locator(".admin-certificate-item")
    .first()
    .locator(".admin-certificate-page input[type=file]")
    .setInputFiles({
      name: "registration-updated.webp",
      mimeType: "image/webp",
      buffer: await readFile(
        new URL(
          "../../public/assets/business-registration-2026-preview.webp",
          import.meta.url,
        ),
      ),
    });
  await expect(
    page.locator(".admin-certificate-item").first().locator("summary img"),
  ).toHaveAttribute("src", /^blob:/);
  await page.getByRole("button", { name: /Xem trước/ }).click();
  await expect(page.getByText("Bữa ăn mới mỗi ngày")).toBeVisible();
  await expect(
    page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('[data-editor-slider-slot="home.solutions.factory.2"]'),
  ).toHaveAttribute("src", /^blob:/);
  await expect(
    page
      .frameLocator('iframe[title^="Bản xem trực tiếp"]')
      .locator('[data-editor-slider-slot="home.gallery.service.1"]'),
  ).toHaveAttribute("src", `/assets/${galleryReplacement}`);
  await expect(page.getByText("Ảnh mới (4)")).toBeVisible();
  await expect(page.getByText("Ảnh trong slider (3)")).toBeVisible();
  await expect(page.getByText(/Thay hoặc xóa ảnh/)).toBeVisible();
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp draft123/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Xem trước (nháp)" }),
  ).toBeVisible();
  await expect(page.getByText("Văn bản (1)")).toBeVisible();
  expect(saved.baseHead).toBe("abc123");
  expect(saved.text["home.hero.line1"]).toBe("Bữa ăn mới mỗi ngày");
  expect(saved.theme).toEqual({});
  expect(saved.layout).toEqual({ sections: {}, items: {} });
  expect(saved.buttons["home.hero.consult"].label).toBe("Tư vấn ngay");
  expect(saved.deletes).toContain("gallery-phuc-vu-01.webp");
  expect(saved.deletes).toContain("business-registration-2026.webp");
  expect(saved.replacements["business-registration-2026.webp"]).toMatch(
    /^upload-.*\.webp$/,
  );
  expect(saved.certificates[0].pages[0].image).toBe(
    `/assets/${saved.replacements["business-registration-2026.webp"]}`,
  );
  expect(saved.replacements).not.toHaveProperty("gallery-phuc-vu-01.webp");
  expect(saved.uploads).toHaveLength(4);
  expect(saved.uploads[0].category).toBe("Khác");
  expect(saved.uploads[1].category).toBe("Khác");
  expect(
    saved.uploads.find((item) => item.title === "new-photo").category,
  ).toBe("Không gian bếp");
  expect(saved.sliderImages["home.solutions.factory.2"]).toMatch(
    /^\/assets\/upload-.*\.webp$/,
  );
  expect(saved.sliderImages["home.hero.banner.1"]).toMatch(
    /^\/assets\/upload-.*\.webp$/,
  );
  expect(saved.replacements).not.toHaveProperty("home-menu-30-days.jpg");
  expect(saved.sliderImages["home.gallery.service.1"]).toBe(
    `/assets/${galleryReplacement}`,
  );
  expect(saved.uploads[0].id).toMatch(/^upload-.*\.webp$/);
  for (const upload of saved.uploads) {
    const bytes = Buffer.from(upload.base64, "base64");
    expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
    expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
  }
  await page.getByRole("button", { name: "Xuất bản" }).click();
  await expect(
    page.getByText("Website sẽ cập nhật sau khi build và triển khai xong."),
  ).toBeVisible();
});

test("admin previews and saves colors without a separate layout panel", async ({
  page,
}) => {
  let saved;
  let currentContent = content;
  let draftHead = null;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: draftHead || "head123",
        draftHead,
        publishedHead: "head123",
        hasUnpublishedDraft: Boolean(draftHead),
        content: currentContent,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    currentContent = {
      ...currentContent,
      theme: saved.theme,
      layout: saved.layout,
    };
    draftHead = "draft123456";
    return route.fulfill({ json: { draftCommit: draftHead } });
  });
  await page.goto("/admin/");
  await expect(page.getByRole("button", { name: "Bố cục" })).toHaveCount(0);
  await page.getByRole("button", { name: "Màu sắc" }).click();
  await page
    .locator(".admin-color-grid")
    .first()
    .locator('input[type="color"]')
    .first()
    .fill("#123456");
  const frame = page.frameLocator('iframe[title^="Bản xem trực tiếp"]');
  await expect(frame.locator("body")).toHaveCSS(
    "background-color",
    "rgb(18, 52, 86)",
  );
  await page.getByLabel("Chọn khối").selectOption("home.solutions");
  await page
    .locator(".admin-color-grid")
    .nth(1)
    .locator('input[type="color"]')
    .first()
    .fill("#abcdef");
  await expect(frame.locator("#solutions")).toHaveCSS(
    "background-color",
    "rgb(171, 205, 239)",
  );
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp draft123/)).toBeVisible();
  expect(saved.theme.global.background).toBe("#123456");
  expect(saved.theme.blocks["home.solutions"].background).toBe("#abcdef");
  expect(saved.layout).toEqual({ sections: {}, items: {} });
});

test("admin restores only the selected block palette while keeping other colors", async ({
  page,
}) => {
  let saved;
  let currentContent = content;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        draftHead: null,
        publishedHead: "head123",
        hasUnpublishedDraft: false,
        content: currentContent,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    currentContent = { ...currentContent, theme: saved.theme };
    return route.fulfill({ json: { draftCommit: "draft123456" } });
  });
  await page.goto("/admin/");
  await page.getByRole("button", { name: "Màu sắc" }).click();
  const globalBackground = page
    .locator(".admin-color-grid")
    .first()
    .getByLabel("Chọn màu Nền trang");
  const blockBackground = page
    .locator(".admin-color-grid")
    .nth(1)
    .getByLabel("Chọn màu Nền trang");
  const resetBlock = page.getByRole("button", {
    name: /Khôi phục màu gốc của khối/,
  });
  await expect(resetBlock).toBeDisabled();
  await globalBackground.fill("#123456");
  await page.getByLabel("Chọn khối").selectOption("home.intro");
  await blockBackground.fill("#112233");
  await page.getByLabel("Chọn khối").selectOption("home.solutions");
  await blockBackground.fill("#abcdef");
  await expect(resetBlock).toBeEnabled();
  await resetBlock.click();
  await expect(blockBackground).toHaveValue("#123456");
  await expect(resetBlock).toBeDisabled();
  await page.getByLabel("Chọn khối").selectOption("home.intro");
  await expect(blockBackground).toHaveValue("#112233");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp draft123/)).toBeVisible();
  expect(saved.theme.global.background).toBe("#123456");
  expect(saved.theme.blocks["home.intro"].background).toBe("#112233");
  expect(saved.theme.blocks["home.solutions"]).toBeUndefined();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(async () =>
      page
        .locator(".admin-design-panel")
        .evaluate((element) => element.scrollWidth <= element.clientWidth),
    )
    .toBe(true);
});

test("admin drags sections and cards directly in the content preview", async ({
  page,
}) => {
  let saved;
  let currentContent = content;
  let draftHead = null;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: draftHead || "head123",
        draftHead,
        publishedHead: "head123",
        hasUnpublishedDraft: Boolean(draftHead),
        content: currentContent,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    currentContent = { ...currentContent, layout: saved.layout };
    draftHead = "draft123456";
    return route.fulfill({ json: { draftCommit: draftHead } });
  });
  await page.goto("/admin/");
  const frame = page.frameLocator('iframe[title^="Bản xem trực tiếp"]');
  const sectionHandle = frame.getByRole("button", {
    name: "Kéo khối Giới thiệu ngắn",
  });
  const sectionDestination = frame.locator(
    '[data-layout-section="solutions"] .section-heading',
  );
  await sectionHandle.scrollIntoViewIfNeeded();
  await sectionDestination.scrollIntoViewIfNeeded();
  const sectionSourceBox = await sectionHandle.boundingBox();
  const sectionDestinationBox = await sectionDestination.boundingBox();
  await page.mouse.move(
    sectionSourceBox.x + sectionSourceBox.width / 2,
    sectionSourceBox.y + sectionSourceBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    sectionDestinationBox.x + 40,
    sectionDestinationBox.y + 15,
    { steps: 12 },
  );
  await page.mouse.up();
  await expect
    .poll(async () =>
      frame
        .locator("main#top > [data-layout-section]")
        .evaluateAll((nodes) =>
          nodes.slice(0, 3).map((node) => node.dataset.layoutSection),
        ),
    )
    .toEqual(["solutions", "intro", "promise"]);
  const itemHandle = frame.getByRole("button", {
    name: /Kéo mục Suất ăn nhà máy/,
  });
  const destination = frame.locator(
    '.solution-card[data-solution="van-phong"]',
  );
  await itemHandle.scrollIntoViewIfNeeded();
  await destination.scrollIntoViewIfNeeded();
  const sourceBox = await itemHandle.boundingBox();
  const destinationBox = await destination.boundingBox();
  await page.mouse.move(
    sourceBox.x + sourceBox.width / 2,
    sourceBox.y + sourceBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    destinationBox.x + destinationBox.width / 2,
    destinationBox.y + destinationBox.height / 2,
    { steps: 12 },
  );
  await page.mouse.up();
  await expect(
    frame.locator(".solution-grid > [data-layout-item]").first(),
  ).toHaveAttribute("data-layout-item", "van-phong");
  await frame.locator('.solution-card[data-solution="van-phong"] h3').click();
  await expect(page.locator(".admin-inline-editor textarea")).toHaveValue(
    "Suất ăn văn phòng",
  );
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp draft123/)).toBeVisible();
  expect(saved.layout.sections.home.slice(0, 3)).toEqual([
    "solutions",
    "intro",
    "promise",
  ]);
  expect(saved.layout.items["home.solutions"]).toEqual([
    "van-phong",
    "nha-may",
    "hop-dong",
  ]);
});

test("dragging a section near the preview edge scrolls the page inside the frame", async ({
  page,
}) => {
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        draftHead: null,
        publishedHead: "head123",
        hasUnpublishedDraft: false,
        content,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.goto("/admin/");
  const frame = page.frameLocator('iframe[title^="Bản xem trực tiếp"]');
  const handle = frame.getByRole("button", {
    name: "Kéo khối Giới thiệu ngắn",
  });
  await handle.scrollIntoViewIfNeeded();
  const frameBox = await page
    .locator('iframe[title^="Bản xem trực tiếp"]')
    .boundingBox();
  const handleBox = await handle.boundingBox();
  const footerTop = await page
    .locator(".admin-publish-bar")
    .evaluate((element) => element.getBoundingClientRect().top);
  const start = await frame
    .locator("html")
    .evaluate((element) => element.ownerDocument.scrollingElement.scrollTop);
  await page.mouse.move(
    handleBox.x + handleBox.width / 2,
    handleBox.y + handleBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    frameBox.x + frameBox.width / 2,
    Math.min(frameBox.y + frameBox.height - 18, footerTop - 18),
    { steps: 18 },
  );
  await expect
    .poll(
      () =>
        frame
          .locator("html")
          .evaluate(
            (element) => element.ownerDocument.scrollingElement.scrollTop,
          ),
      { timeout: 5000 },
    )
    .toBeGreaterThan(start + 200);
  await page.mouse.up();
});

test("admin undoes edits step by step and restores all to the last saved draft", async ({
  page,
}) => {
  let currentContent = content;
  let draftHead = null;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: draftHead || "head123",
        draftHead,
        publishedHead: "head123",
        hasUnpublishedDraft: Boolean(draftHead),
        content: currentContent,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    const saved = route.request().postDataJSON();
    currentContent = {
      ...currentContent,
      text: saved.text,
      buttons: saved.buttons,
      theme: saved.theme,
      layout: saved.layout,
      sliderImages: saved.sliderImages,
      certificates: saved.certificates,
    };
    draftHead = "draft123456";
    return route.fulfill({ json: { draftCommit: draftHead } });
  });
  await page.goto("/admin/");
  const frame = page.frameLocator('iframe[title^="Bản xem trực tiếp"]');
  const undo = page.getByRole("button", { name: "Hoàn tác bước trước" });
  const reset = page.getByRole("button", { name: "Khôi phục tất cả" });
  await expect(undo).toBeDisabled();
  await expect(reset).toBeDisabled();

  await frame
    .getByRole("button", { name: /Kéo mục Suất ăn nhà máy/ })
    .dragTo(frame.getByRole("button", { name: /Kéo mục Suất ăn văn phòng/ }));
  await expect(
    frame.locator(".solution-grid > [data-layout-item]").first(),
  ).toHaveAttribute("data-layout-item", "van-phong");
  await page.getByRole("button", { name: "Màu sắc" }).click();
  const color = page
    .locator(".admin-color-grid")
    .first()
    .locator('input[type="color"]')
    .first();
  const originalColor = await color.inputValue();
  await color.fill("#123456");
  await page.getByRole("button", { name: "Nội dung" }).click();
  const title = frame.locator('.solution-card[data-solution="van-phong"] h3');
  await title.click();
  await page.locator(".admin-inline-editor textarea").fill("Văn phòng đã sửa");
  await expect(title).toHaveText("Văn phòng đã sửa");

  await undo.click();
  await expect(title).toHaveText("Suất ăn văn phòng");
  await page.getByRole("button", { name: "Màu sắc" }).click();
  await expect(color).toHaveValue("#123456");
  await undo.click();
  await expect(color).toHaveValue(originalColor);
  await page.getByRole("button", { name: "Nội dung" }).click();
  await expect(
    frame.locator(".solution-grid > [data-layout-item]").first(),
  ).toHaveAttribute("data-layout-item", "van-phong");
  await undo.click();
  await expect(
    frame.locator(".solution-grid > [data-layout-item]").first(),
  ).toHaveAttribute("data-layout-item", "nha-may");
  await expect(undo).toBeDisabled();

  await page.getByRole("button", { name: "Màu sắc" }).click();
  await color.fill("#345678");
  await reset.click();
  await expect(color).toHaveValue(originalColor);
  await undo.click();
  await expect(color).toHaveValue("#345678");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp draft123/)).toBeVisible();
  await expect(undo).toBeDisabled();
  await color.fill("#abcdef");
  await reset.click();
  await expect(color).toHaveValue("#345678");
});

test("admin can undo an image upload before saving", async ({ page }) => {
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        draftHead: null,
        publishedHead: "head123",
        hasUnpublishedDraft: false,
        content,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.goto("/admin/");
  const frame = page.frameLocator('iframe[title^="Bản xem trực tiếp"]');
  const heroImage = frame.locator(".hero-slide.is-active img");
  const originalSrc = await heroImage.getAttribute("src");
  await heroImage.click();
  await page.locator(".admin-image-picker input[type=file]").setInputFiles({
    name: "replacement.png",
    mimeType: "image/png",
    buffer: await readFile(
      new URL("../../public/assets/zalo.png", import.meta.url),
    ),
  });
  await expect(heroImage).toHaveAttribute("src", /^blob:/);
  await page.getByRole("button", { name: "Hoàn tác bước trước" }).click();
  await expect(heroImage).toHaveAttribute("src", originalSrc);
  await expect(
    page.getByRole("button", { name: "Khôi phục tất cả" }),
  ).toBeDisabled();
});

test("uploading a logo replaces the existing logo in one draft", async ({
  page,
}) => {
  let saved;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        publishedHead: "head123",
        draftHead: null,
        hasUnpublishedDraft: false,
        content,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    return route.fulfill({ json: { draftCommit: "draft123456" } });
  });
  await page.goto("/admin/");
  await page.getByRole("button", { name: "Hình ảnh" }).click();
  await page.getByLabel("Lọc nhóm ảnh").selectOption("Logo");
  await expect(page.locator(".admin-media-card")).toHaveCount(1);
  await expect(page.getByText("Xóa ảnh này trong bản nháp")).toHaveCount(0);
  await page.getByRole("button", { name: "+ Thêm ảnh" }).click();
  const dialog = page.getByRole("dialog", { name: "Thêm ảnh" });
  await dialog.getByLabel("Nhóm ảnh").selectOption("Logo");
  await dialog.locator("input[type=file]").setInputFiles({
    name: "new-logo.png",
    mimeType: "image/png",
    buffer: await readFile(
      new URL("../../public/assets/zalo.png", import.meta.url),
    ),
  });
  await dialog.getByRole("button", { name: "Thay trong bản nháp" }).click();
  await expect(page.locator(".admin-media-card")).toHaveCount(1);
  await expect(
    page.locator(".admin-media-card").getByLabel("Tên ảnh"),
  ).toHaveValue("new-logo");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp/)).toBeVisible();
  expect(saved.deletes).toEqual(["logo.png"]);
  expect(saved.uploads).toHaveLength(1);
  expect(saved.uploads[0].category).toBe("Logo");
  expect(saved.replacements["logo.png"]).toBe(saved.uploads[0].id);
});

test("replacing the logo from the content preview keeps only the newest logo", async ({
  page,
}) => {
  let saved;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        publishedHead: "head123",
        draftHead: null,
        hasUnpublishedDraft: false,
        content,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    return route.fulfill({ json: { draftCommit: "draft123456" } });
  });
  await page.goto("/admin/");
  const logo = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator(".site-header .brand img");
  await logo.click();
  const picker = page
    .getByRole("complementary", { name: "Thay logo website" })
    .locator('input[type="file"]');
  const image = await readFile(
    new URL("../../public/assets/zalo.png", import.meta.url),
  );
  await picker.setInputFiles({
    name: "logo-first.png",
    mimeType: "image/png",
    buffer: image,
  });
  await expect(logo).toHaveAttribute("src", /^blob:/);
  const firstPreview = await logo.getAttribute("src");
  await picker.setInputFiles({
    name: "logo-second.png",
    mimeType: "image/png",
    buffer: image,
  });
  await expect(logo).toHaveAttribute("src", /^blob:/);
  await expect.poll(() => logo.getAttribute("src")).not.toBe(firstPreview);
  await page.getByRole("button", { name: "Hình ảnh" }).click();
  await page.getByLabel("Lọc nhóm ảnh").selectOption("Logo");
  await expect(page.locator(".admin-media-card")).toHaveCount(1);
  await expect(
    page.locator(".admin-media-card").getByLabel("Tên ảnh"),
  ).toHaveValue("logo-second");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp/)).toBeVisible();
  expect(saved.uploads).toHaveLength(1);
  expect(saved.uploads[0].category).toBe("Logo");
  expect(saved.deletes).toEqual(["logo.png"]);
  expect(saved.replacements["logo.png"]).toBe(saved.uploads[0].id);
});

test("a logo saved in the draft can be replaced again from the content preview", async ({
  page,
}) => {
  const oldDraftId = "upload-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png";
  const image = await readFile(
    new URL("../../public/assets/zalo.png", import.meta.url),
  );
  const draftContent = {
    ...content,
    images: { ...content.images, "logo.png": `/assets/${oldDraftId}` },
  };
  const draftMedia = [
    ...media.filter((item) => item.id !== "logo.png"),
    {
      id: oldDraftId,
      src: `/assets/${oldDraftId}`,
      category: "Logo",
      title: "Logo nháp",
      width: 300,
      height: 300,
      protected: true,
    },
  ];
  let saved;
  await page.route(`**/api/admin/asset/${oldDraftId}`, (route) =>
    route.fulfill({ body: image, contentType: "image/png" }),
  );
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "draft123",
        publishedHead: "head123",
        draftHead: "draft123",
        hasUnpublishedDraft: true,
        content: draftContent,
        publishedContent: content,
        media: draftMedia,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    return route.fulfill({ json: { draftCommit: "draft456789" } });
  });
  await page.goto("/admin/");
  const logo = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator(".site-header .brand img");
  await expect(logo).toHaveAttribute("src", `/api/admin/asset/${oldDraftId}`);
  await logo.click();
  const picker = page
    .getByRole("complementary", { name: "Thay logo website" })
    .locator('input[type="file"]');
  await picker.setInputFiles({
    name: "updated-logo.png",
    mimeType: "image/png",
    buffer: image,
  });
  await expect(logo).toHaveAttribute("src", /^blob:/);
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp/)).toBeVisible();
  expect(saved.uploads).toHaveLength(1);
  expect(saved.uploads[0].category).toBe("Logo");
  expect(saved.deletes).toEqual([oldDraftId]);
  expect(saved.replacements[oldDraftId]).toBe(saved.uploads[0].id);
});

test("adding a certificate stores its ordered pages as one item", async ({
  page,
}) => {
  let saved;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: "head123",
        publishedHead: "head123",
        draftHead: null,
        hasUnpublishedDraft: false,
        content,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    saved = route.request().postDataJSON();
    return route.fulfill({ json: { draftCommit: "draft123456" } });
  });
  await page.goto("/admin/");
  await page.getByRole("button", { name: "Hình ảnh" }).click();
  await page.getByLabel("Lọc nhóm ảnh").selectOption("Chứng chỉ – Chứng nhận");
  await expect(page.locator(".admin-certificate-item")).toHaveCount(10);
  const oldCertificate = page.locator(".admin-certificate-item").first();
  const oldTitle = await oldCertificate.locator("summary strong").textContent();
  await oldCertificate.locator("summary").click();
  await oldCertificate
    .getByRole("button", { name: "Xóa chứng nhận", exact: true })
    .click();
  await expect(page.locator(".admin-certificate-item")).toHaveCount(9);
  await page.getByRole("button", { name: "+ Thêm chứng nhận" }).click();
  const form = page.locator(".admin-certificate-create");
  await form.getByLabel("Tên chứng nhận").fill("Chứng nhận mới");
  await expect(page.getByLabel("Loại chứng nhận")).toHaveCount(0);
  const buffer = await readFile(
    new URL("../../public/assets/zalo.png", import.meta.url),
  );
  await form.locator("input[type=file]").setInputFiles([
    { name: "trang-1.png", mimeType: "image/png", buffer },
    { name: "trang-2.png", mimeType: "image/png", buffer },
    { name: "trang-3.png", mimeType: "image/png", buffer },
  ]);
  await form.getByRole("button", { name: "Tạo chứng nhận" }).click();
  await expect(page.locator(".admin-certificate-item")).toHaveCount(10);
  const added = page.locator(".admin-certificate-item").first();
  await expect(added).toContainText("Chứng nhận mới");
  await expect(added.locator("summary img")).toHaveAttribute("src", /^blob:/);
  await added.locator("summary").click();
  await expect(added.locator(".admin-certificate-page")).toHaveCount(3);
  await added
    .locator(".admin-certificate-page")
    .last()
    .getByRole("button", { name: "↑ Lên" })
    .click();
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp/)).toBeVisible();
  expect(saved.uploads).toHaveLength(3);
  expect(
    saved.uploads.every((item) => item.category === "Chứng chỉ – Chứng nhận"),
  ).toBe(true);
  expect(saved.certificates).toHaveLength(10);
  expect(saved.certificates.some((item) => item.title === oldTitle)).toBe(
    false,
  );
  expect(saved.certificates[0].title).toBe("Chứng nhận mới");
  expect(saved.certificates[0].category).toBe(saved.certificates[0].title);
  expect(saved.certificates[0].pages.map((item) => item.image)).toEqual(
    [saved.uploads[0], saved.uploads[2], saved.uploads[1]].map(
      (item) => `/assets/${item.id}`,
    ),
  );
});

test("publishing with unsaved edits saves the draft first", async ({
  page,
}) => {
  const calls = [];
  let draftHead = null;
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route("**/api/admin/state", (route) =>
    route.fulfill({
      json: {
        head: draftHead || "head123",
        publishedHead: "head123",
        draftHead,
        hasUnpublishedDraft: Boolean(draftHead),
        content,
        publishedContent: content,
        media,
        publishedMedia: media,
      },
    }),
  );
  await page.route("**/api/admin/draft", (route) => {
    calls.push("draft");
    draftHead = "draft123456";
    return route.fulfill({ json: { draftCommit: draftHead } });
  });
  await page.route("**/api/admin/publish", (route) => {
    calls.push("publish");
    expect(route.request().postDataJSON()).toEqual({
      draftHead: "draft123456",
      publishedHead: "head123",
    });
    return route.fulfill({
      json: { ok: true, commit: "publish123456", draftReset: true },
    });
  });
  await page.goto("/admin/");
  await expect(page.getByRole("button", { name: "Xuất bản" })).toBeDisabled();
  const liveHero = page
    .frameLocator('iframe[title^="Bản xem trực tiếp"]')
    .locator('[data-admin-field="home.hero.line1"]');
  await liveHero.click();
  await page
    .locator(".admin-inline-editor textarea")
    .fill("Bữa ăn mới mỗi ngày");
  await expect(page.getByRole("button", { name: "Lưu nháp" })).toBeEnabled();
  await page.getByRole("button", { name: "Xuất bản" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Website sẽ cập nhật sau khi build và triển khai xong.",
  );
  expect(calls).toEqual(["draft", "publish"]);
});
