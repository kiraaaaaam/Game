import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../App";
import { GAME_STORAGE_KEY, PARTNER_REF_STORAGE_KEY } from "../game/storage";
import { useGameStore } from "../store/gameStore";
import { useSettingsStore } from "../store/settingsStore";

function renderApp() {
  useSettingsStore.getState().hydrate();
  useGameStore.getState().hydrate();
  return render(<App />);
}

function makeApiResponse(items: Array<{ name: string; id: number }>) {
  return {
    name: "mock",
    pokemon: items.map((item, idx) => ({
      slot: idx + 1,
      pokemon: {
        name: item.name,
        url: `https://pokeapi.co/api/v2/pokemon/${item.id}/`,
      },
    })),
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("App integration: partner API, race condition, settings, gameplay", () => {
  it("shows loading state and then renders pokemon from partner API", async () => {
    const deferred = createDeferred<Response>();
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(deferred.promise);

    renderApp();

    expect(screen.getByText(/Загрузка покемонов/i)).toBeInTheDocument();

    deferred.resolve(
      jsonResponse(
        makeApiResponse([
          { name: "charmander", id: 4 },
          { name: "vulpix", id: 37 },
        ])
      )
    );

    expect(await screen.findByText("Charmander")).toBeInTheDocument();
    expect(screen.getByText("Vulpix")).toBeInTheDocument();
  });

  it("handles server error and allows retry without reloading page", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ error: "fail" }, 500))
      .mockResolvedValueOnce(
        jsonResponse(makeApiResponse([{ name: "charmander", id: 4 }]))
      );

    renderApp();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Не удалось загрузить данные/i);

    await user.click(screen.getByRole("button", { name: "Повторить" }));

    expect(await screen.findByText("Charmander")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not crash on unexpected API response format", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ unexpected: "shape" })
    );

    renderApp();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Не удалось загрузить данные/i
    );
    // Game board is still rendered and playable
    expect(screen.getByRole("grid", { name: /Сетка 4 на 4/i })).toBeInTheDocument();
  });

  it("shows empty state when API returns no items or search matches nothing", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(makeApiResponse([{ name: "charmander", id: 4 }]))
    );

    renderApp();

    expect(await screen.findByText("Charmander")).toBeInTheDocument();

    const searchInput = screen.getByLabelText("Поиск покемона");
    await user.type(searchInput, "zzzzz");

    expect(screen.getByText("Ничего не найдено")).toBeInTheDocument();
  });

  it("prevents stale response from overwriting newer filter selection (race condition)", async () => {
    const user = userEvent.setup();

    const fireDeferred = createDeferred<Response>();
    const waterDeferred = createDeferred<Response>();
    const grassDeferred = createDeferred<Response>();

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/type/fire")) return fireDeferred.promise;
      if (url.includes("/type/water")) return waterDeferred.promise;
      if (url.includes("/type/grass")) return grassDeferred.promise;
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderApp();

    fireDeferred.resolve(
      jsonResponse(makeApiResponse([{ name: "charmander", id: 4 }]))
    );
    expect(await screen.findByText("Charmander")).toBeInTheDocument();

    // User rapidly switches Water -> Grass
    await user.click(screen.getByRole("button", { name: "Вода" }));
    await user.click(screen.getByRole("button", { name: "Трава" }));

    // Grass resolves first
    grassDeferred.resolve(
      jsonResponse(makeApiResponse([{ name: "bulbasaur", id: 1 }]))
    );
    expect(await screen.findByText("Bulbasaur")).toBeInTheDocument();

    // Water resolves later — must NOT overwrite Grass!
    let waterJsonPromise: Promise<unknown> | null = null;
    const waterResponse = jsonResponse(
      makeApiResponse([{ name: "squirtle", id: 7 }])
    );
    const originalJson = waterResponse.json.bind(waterResponse);
    waterResponse.json = () => {
      waterJsonPromise = originalJson();
      return waterJsonPromise;
    };

    await act(async () => {
      waterDeferred.resolve(waterResponse);
      await waterDeferred.promise;
      await Promise.resolve();
      if (waterJsonPromise) {
        await waterJsonPromise;
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(screen.getByText("Bulbasaur")).toBeInTheDocument();
    expect(screen.queryByText("Squirtle")).not.toBeInTheDocument();
  });

  it("keeps selected mascot when switching to another pokemon type filter", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/type/fire")) {
        return Promise.resolve(
          jsonResponse(makeApiResponse([{ name: "charmander", id: 4 }]))
        );
      }
      if (url.includes("/type/water")) {
        return Promise.resolve(
          jsonResponse(makeApiResponse([{ name: "squirtle", id: 7 }]))
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { unmount } = renderApp();

    const charmanderBtn = await screen.findByRole("button", {
      name: /Charmander/i,
    });
    await user.click(charmanderBtn);
    expect(screen.getByText("Талисман партии: Charmander")).toBeInTheDocument();

    // Switch filter to Water — Charmander must stay active without an error notice
    await user.click(screen.getByRole("button", { name: "Вода" }));
    expect(await screen.findByText("Squirtle")).toBeInTheDocument();
    expect(screen.getByText("Талисман партии: Charmander")).toBeInTheDocument();
    expect(
      screen.queryByText(/Сохранённый талисман больше недоступен у партнёра/i)
    ).not.toBeInTheDocument();

    // Re-mount while on Water — Charmander is restored as mascot
    unmount();
    renderApp();
    expect(await screen.findByText("Squirtle")).toBeInTheDocument();
    expect(
      await screen.findByText("Талисман партии: Charmander")
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Сохранённый талисман больше недоступен у партнёра/i)
    ).not.toBeInTheDocument();
  });

  it("keeps game progress when saved mascot is removed by partner", async () => {
    localStorage.setItem(
      GAME_STORAGE_KEY,
      JSON.stringify({
        board: [
          [64, 64, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
        score: 128,
        bestScore: 256,
        hasWon: false,
        status: "playing",
        tasks: [],
        taskDraft: "",
      })
    );
    localStorage.setItem(
      PARTNER_REF_STORAGE_KEY,
      JSON.stringify({ selectedType: "fire", selectedMascotId: 9999 })
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(makeApiResponse([{ name: "charmander", id: 4 }]))
    );

    renderApp();

    expect(await screen.findByText("Charmander")).toBeInTheDocument();
    expect(
      screen.getByText(/Сохранённый талисман больше недоступен у партнёра/i)
    ).toBeInTheDocument();

    expect(screen.getByLabelText("Очки")).toHaveTextContent("128");
    expect(screen.getByLabelText("Рекорд")).toHaveTextContent("256");
  });

  it("persists theme setting and updates distant UI parts without prop drilling", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(makeApiResponse([{ name: "charmander", id: 4 }]))
    );

    const { unmount } = renderApp();

    expect(screen.getByText(/Оформление: светлая тема/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Тёмная тема" }));

    expect(screen.getByText(/Оформление: тёмная тема/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Светлая тема" })
    ).toHaveAttribute("aria-pressed", "true");

    unmount();
    useSettingsStore.setState({ theme: "light" });

    // Re-mount verifies theme is restored from persistent storage regardless of JSON shape
    renderApp();
    expect(screen.getByText(/Оформление: тёмная тема/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Светлая тема" })
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("handles keyboard move and New Game button", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      GAME_STORAGE_KEY,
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

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(makeApiResponse([{ name: "charmander", id: 4 }]))
    );

    renderApp();

    const cellsBefore = screen.getAllByRole("gridcell");
    expect(cellsBefore[0]).toHaveTextContent("2");
    expect(cellsBefore[1]).toHaveTextContent("2");

    await user.keyboard("{ArrowLeft}");

    expect(screen.getAllByRole("gridcell")[0]).toHaveTextContent("4");
    expect(screen.getByLabelText("Очки")).toHaveTextContent("4");
    expect(screen.getByLabelText("Рекорд")).toHaveTextContent("4");

    await user.click(screen.getByRole("button", { name: "Новая игра" }));

    expect(screen.getByLabelText("Очки")).toHaveTextContent("0");
    expect(screen.getByLabelText("Рекорд")).toHaveTextContent("4");
  });

  it("typing a goal survives game moves and New Game", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      GAME_STORAGE_KEY,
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

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(makeApiResponse([{ name: "charmander", id: 4 }]))
    );

    renderApp();

    const goalInput = screen.getByLabelText("Новая цель");
    await user.type(goalInput, "Собрать 128");
    await user.click(screen.getByRole("button", { name: "Добавить" }));
    expect(screen.getByText("Собрать 128")).toBeInTheDocument();

    await user.type(goalInput, "Дойти до 512");
    goalInput.blur();

    // Perform an actual game move and restart
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByLabelText("Очки")).toHaveTextContent("4");

    await user.click(screen.getByRole("button", { name: "Новая игра" }));
    expect(screen.getByLabelText("Очки")).toHaveTextContent("0");

    // Both typed draft and saved goal survive game actions
    expect(goalInput).toHaveValue("Дойти до 512");
    expect(screen.getByText("Собрать 128")).toBeInTheDocument();
  });
});
