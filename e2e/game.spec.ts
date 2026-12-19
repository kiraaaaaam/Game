import { expect, test } from "@playwright/test";

test.describe("2048 main gameplay and partner integration", () => {
  test("plays 2048, updates score, saves progress across reload, and resets on New Game", async ({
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

    await page.goto("/");

    const cells = page.getByRole("gridcell");
    await expect(page.getByRole("heading", { name: "2048" })).toBeVisible();
    await expect(cells).toHaveCount(16);
    await expect(cells.nth(0)).toHaveText("2");
    await expect(cells.nth(1)).toHaveText("2");

    await page.keyboard.press("ArrowLeft");

    await expect(cells.nth(0)).toHaveText("4");
    await expect(page.getByLabel("Очки")).toHaveText("4");
    await expect(page.getByLabel("Рекорд")).toHaveText("4");

    const boardBeforeReload = await cells.allInnerTexts();
    expect(boardBeforeReload.filter((text) => text.trim() !== "")).toHaveLength(2);

    // Progress and board state persist after reload
    await page.reload();
    await expect(page.getByLabel("Очки")).toHaveText("4");
    await expect(page.getByLabel("Рекорд")).toHaveText("4");
    await expect(cells.nth(0)).toHaveText("4");
    await expect(cells).toHaveText(boardBeforeReload);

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

  test("switches pokemon category from mock API and keeps mascot across filters", async ({
    page,
  }) => {
    await page.goto("/");

    const charmander = page.getByRole("button", { name: /Charmander/i });
    await expect(charmander).toBeVisible();
    await charmander.click();
    await expect(page.getByText("Талисман партии: Charmander")).toBeVisible();

    await page.getByRole("button", { name: "Вода" }).click();
    await expect(page.getByRole("button", { name: /Squirtle/i })).toBeVisible();
    await expect(charmander).toBeHidden();
    await expect(page.getByText("Талисман партии: Charmander")).toBeVisible();
    await expect(
      page.getByText(/Сохранённый талисман больше недоступен у партнёра/i)
    ).toBeHidden();

    await page.getByRole("button", { name: /Squirtle/i }).click();
    await expect(page.getByText("Талисман партии: Squirtle")).toBeVisible();
  });

  test("toggles theme and keeps it after reload", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("Оформление: светлая тема")).toBeVisible();

    await page.getByRole("button", { name: "Тёмная тема" }).click();
    await expect(page.getByText("Оформление: тёмная тема")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Оформление: тёмная тема")).toBeVisible();
  });
});
