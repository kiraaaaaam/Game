import { expect, test } from "@playwright/test";
import { setupMockPartnerApi } from "./mockPartnerApi";

const rawBase = process.env.VITE_BASE_PATH ?? "/Game/";
const basePrefix =
  rawBase === "/" ? "" : `/${rawBase.replace(/^\/+|\/+$/g, "")}`;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function appUrl(route: string): string {
  const normalized = route.startsWith("/") ? route : `/${route}`;
  return `${basePrefix}${normalized}`;
}

const HOME_URL_RE = basePrefix
  ? new RegExp(`${escapeRegex(basePrefix)}\\/?$`)
  : /\/$/;

test.describe("2048 gameplay, partner integration, and shareable routes", () => {
  test.beforeEach(async ({ context }) => {
    await setupMockPartnerApi(context);
  });
  test("plays 2048, keeps progress across section navigation and reload, and resets on New Game", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem("simple-2048-save-v1")) {
        localStorage.setItem(
          "simple-2048-save-v1",
          JSON.stringify({
            board: [
              [2, 2, 0, 0],
              [0, 0, 0, 0],
              [0, 0, 0, 0],
              [0, 0, 0, 0],
            ],
            score: 0,
            bestScore: 0,
            hasWon: false,
            status: "playing",
            tasks: [],
            taskDraft: "",
          })
        );
      }
    });

    await page.goto(appUrl("/"));

    const cells = page.getByRole("gridcell");
    await expect(page.getByRole("heading", { name: "2048" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Игра" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    await expect(cells).toHaveCount(16);
    await expect(cells.nth(0)).toHaveText("2");
    await expect(cells.nth(1)).toHaveText("2");

    await page.keyboard.press("ArrowLeft");

    await expect(cells.nth(0)).toHaveText("4");
    // Intentionally broken assertion for HW6 failing-checks PR demo
    await expect(page.getByLabel("Очки")).toHaveText("9999");
    await expect(page.getByLabel("Рекорд")).toHaveText("4");

    const boardBeforeNav = await cells.allInnerTexts();
    expect(boardBeforeNav.filter((text) => text.trim() !== "")).toHaveLength(2);

    // Navigate to catalog and back without full page reload — game progress stays intact
    await page.getByRole("link", { name: "Коллекция" }).click();
    await expect(page).toHaveURL(/\/catalog$/);
    await expect(page.getByRole("link", { name: "Коллекция" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    await expect(page.getByRole("link", { name: /Charmander/i })).toBeVisible();

    await page.getByRole("link", { name: "Игра" }).click();
    await expect(page).toHaveURL(HOME_URL_RE);
    await expect(cells).toHaveText(boardBeforeNav);
    await expect(page.getByLabel("Очки")).toHaveText("4");

    // Progress and board state persist after full reload
    await page.reload();
    await expect(page.getByLabel("Очки")).toHaveText("4");
    await expect(page.getByLabel("Рекорд")).toHaveText("4");
    await expect(cells.nth(0)).toHaveText("4");
    await expect(cells).toHaveText(boardBeforeNav);

    // New game resets score, keeps best score, and starts with two visible tiles
    await page.getByRole("button", { name: "Новая игра" }).click();
    await expect(page.getByLabel("Очки")).toHaveText("0");
    await expect(page.getByLabel("Рекорд")).toHaveText("4");
    const boardAfterReset = await cells.allInnerTexts();
    const nonEmptyAfterReset = boardAfterReset
      .map((text) => text.trim())
      .filter((text) => text !== "");
    expect(nonEmptyAfterReset).toHaveLength(2);
    expect(nonEmptyAfterReset.every((text) => text === "2" || text === "4")).toBe(true);
  });

  test("opens object from filtered and searched catalog, Back restores conditions, Forward reopens object", async ({
    page,
  }) => {
    await page.goto(appUrl("/"));
    await page.getByRole("link", { name: "Коллекция" }).click();
    await expect(page).toHaveURL(/\/catalog$/);

    await page.getByRole("button", { name: "Вода", exact: true }).click();
    await expect(page).toHaveURL(/\/catalog\?type=water/);
    await expect(page.getByRole("link", { name: /Squirtle/i })).toBeVisible();

    const searchInput = page.getByLabel("Поиск покемона");
    await searchInput.pressSequentially("squi");
    await expect(page).toHaveURL(/\/catalog\?type=water&q=squi/);
    await expect(page.getByRole("link", { name: /Squirtle/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Wartortle/i })).toBeHidden();

    // Open concrete pokemon object
    await page.getByRole("link", { name: /Squirtle/i }).click();
    await expect(page).toHaveURL(/\/pokemon\/7$/);
    await expect(page.getByRole("heading", { name: "Squirtle" })).toBeVisible();
    await expect(page.getByText("#7")).toBeVisible();

    // Browser Back restores filter and search query in a single step
    await page.goBack();
    await expect(page).toHaveURL(/\/catalog\?type=water&q=squi/);
    await expect(
      page.getByRole("button", { name: "Вода", exact: true })
    ).toHaveAttribute("aria-pressed", "true");
    await expect(searchInput).toHaveValue("squi");
    await expect(page.getByRole("link", { name: /Squirtle/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Wartortle/i })).toBeHidden();

    // Browser Forward opens Squirtle again
    await page.goForward();
    await expect(page).toHaveURL(/\/pokemon\/7$/);
    await expect(page.getByRole("heading", { name: "Squirtle" })).toBeVisible();

    // Going Back from catalog returns to previous section in one step (not letter by letter)
    await page.goBack();
    await expect(page).toHaveURL(/\/catalog\?type=water&q=squi/);
    await page.goBack();
    await expect(page).toHaveURL(HOME_URL_RE);
    await expect(page.getByRole("grid", { name: /Сетка 4 на 4/i })).toBeVisible();
  });

  test("opens direct link to concrete pokemon in a clean session and survives reload", async ({
    page,
  }) => {
    await page.goto(appUrl("/pokemon/25"));

    await expect(page.getByRole("heading", { name: "Pikachu" })).toBeVisible();
    await expect(page.getByText("#25")).toBeVisible();
    await expect(page.getByRole("link", { name: "Электро" })).toBeVisible();

    await page.reload();

    await expect(page.getByRole("heading", { name: "Pikachu" })).toBeVisible();
    await expect(page.getByText("#25")).toBeVisible();
    await expect(page.getByRole("link", { name: "Электро" })).toBeVisible();
  });

  test("opens direct link to filtered search results in a clean session", async ({
    page,
  }) => {
    await page.goto(appUrl("/catalog?type=grass&q=bulba"));

    await expect(
      page.getByRole("button", { name: "Трава", exact: true })
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Поиск покемона")).toHaveValue("bulba");
    await expect(page.getByRole("link", { name: /Bulbasaur/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Ivysaur/i })).toBeHidden();
  });

  test("supports opening pokemon link in a new tab while keeping current tab unchanged", async ({
    context,
    page,
  }) => {
    await page.goto(appUrl("/catalog?type=fire"));

    const charmanderLink = page.getByRole("link", { name: /Charmander/i });
    await expect(charmanderLink).toBeVisible();

    const [newPage] = await Promise.all([
      context.waitForEvent("page"),
      charmanderLink.click({ modifiers: ["ControlOrMeta"] }),
    ]);

    await newPage.waitForLoadState();
    await expect(newPage).toHaveURL(/\/pokemon\/4$/);
    await expect(newPage.getByRole("heading", { name: "Charmander" })).toBeVisible();

    // Original tab remains on catalog
    await expect(page).toHaveURL(/\/catalog\?type=fire$/);
    await expect(charmanderLink).toBeVisible();
    await newPage.close();
  });

  test("handles unknown route (404) and deleted pokemon with working recovery links", async ({
    page,
  }) => {
    await page.goto(appUrl("/some-unknown-address"));
    await expect(
      page.getByRole("heading", { name: /Страница не найдена/i })
    ).toBeVisible();

    await page.getByRole("link", { name: "Открыть коллекцию покемонов" }).click();
    await expect(page).toHaveURL(/\/catalog$/);
    await expect(page.getByRole("link", { name: /Charmander/i })).toBeVisible();

    await page.goto(appUrl("/pokemon/99999"));
    await expect(
      page.getByRole("heading", { name: /Покемон не найден/i })
    ).toBeVisible();
    await expect(page.getByRole("alert")).toHaveText(/удалён у партнёра/i);

    await page.getByRole("link", { name: "Перейти к игре 2048" }).click();
    await expect(page).toHaveURL(HOME_URL_RE);
    await expect(page.getByRole("grid", { name: /Сетка 4 на 4/i })).toBeVisible();
  });

  test("retries temporary loading error on pokemon detail page at the same URL", async ({
    page,
  }) => {
    let shouldFail = true;
    await page.route("**/api/v2/pokemon/25", async (route) => {
      if (shouldFail) {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Temporary failure" }),
        });
        return;
      }
      await route.fallback();
    });

    await page.goto(appUrl("/pokemon/25"));
    await expect(page.getByRole("alert")).toContainText(
      /Не удалось загрузить данные/i
    );

    shouldFail = false;
    await page.getByRole("button", { name: "Повторить" }).click();
    await expect(page).toHaveURL(/\/pokemon\/25$/);
    await expect(page.getByRole("heading", { name: "Pikachu" })).toBeVisible();
  });

  test("keeps mascot across filters and persists theme after reload", async ({
    page,
  }) => {
    await page.goto(appUrl("/catalog"));

    await expect(page.getByRole("link", { name: /Charmander/i })).toBeVisible();
    await page
      .getByRole("button", { name: /Выбрать талисманом Charmander/i })
      .click();
    await expect(page.getByText("Талисман партии: Charmander")).toBeVisible();

    await page.getByRole("button", { name: "Вода", exact: true }).click();
    await expect(page.getByRole("link", { name: /Squirtle/i })).toBeVisible();
    await expect(page.getByText("Талисман партии: Charmander")).toBeVisible();
    await expect(
      page.getByText(/Сохранённый талисман больше недоступен у партнёра/i)
    ).toBeHidden();

    await expect(page.getByText("Оформление: светлая тема")).toBeVisible();
    await page.getByRole("button", { name: "Тёмная тема" }).click();
    await expect(page.getByText("Оформление: тёмная тема")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Оформление: тёмная тема")).toBeVisible();
    await expect(page.getByText("Талисман партии: Charmander")).toBeVisible();
  });
});
