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

    await expect(page.getByRole("heading", { name: "2048" })).toBeVisible();
    await expect(page.getByRole("gridcell")).toHaveCount(16);

    await page.keyboard.press("ArrowLeft");

    await expect(page.getByLabel("Очки")).toHaveText("4");
    await expect(page.getByLabel("Рекорд")).toHaveText("4");

    // Progress persists after reload
    await page.reload();
    await expect(page.getByLabel("Очки")).toHaveText("4");
    await expect(page.getByLabel("Рекорд")).toHaveText("4");

    // New game resets score, keeps best score
    await page.getByRole("button", { name: "Новая игра" }).click();
    await expect(page.getByLabel("Очки")).toHaveText("0");
    await expect(page.getByLabel("Рекорд")).toHaveText("4");
  });

  test("switches pokemon category from mock API and selects mascot", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("button", { name: /Charmander/i })).toBeVisible();

    await page.getByRole("button", { name: "Вода" }).click();
    await expect(page.getByRole("button", { name: /Squirtle/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Charmander/i })).toBeHidden();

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
