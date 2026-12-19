import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import { GAME_STORAGE_KEY, PARTNER_REF_STORAGE_KEY } from "../game/storage";
import { useGameStore } from "../store/gameStore";
import { useSettingsStore } from "../store/settingsStore";

function renderApp(initialPath = "/") {
  useSettingsStore.getState().hydrate();
  useGameStore.getState().hydrate();
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AppRoutes />
    </MemoryRouter>
  );
}

function makeTypeResponse(items: Array<{ name: string; id: number }>) {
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

function makeDetailResponse(item: {
  id: number;
  name: string;
  types: string[];
  height?: number;
  weight?: number;
}) {
  return {
    id: item.id,
    name: item.name,
    height: item.height ?? 6,
    weight: item.weight ?? 85,
    sprites: {
      front_default: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${item.id}.png`,
    },
    types: item.types.map((t, idx) => ({
      slot: idx + 1,
      type: { name: t },
    })),
    stats: [
      { base_stat: 45, stat: { name: "hp" } },
      { base_stat: 55, stat: { name: "attack" } },
    ],
    abilities: [{ ability: { name: "static" } }],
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

describe("App integration: routing, partner API, race condition, settings, gameplay", () => {
  it("shows loading state and then renders pokemon in catalog", async () => {
    const deferred = createDeferred<Response>();
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(deferred.promise);

    renderApp("/catalog");

    expect(screen.getByText(/Загрузка покемонов/i)).toBeInTheDocument();

    deferred.resolve(
      jsonResponse(
        makeTypeResponse([
          { name: "charmander", id: 4 },
          { name: "vulpix", id: 37 },
        ])
      )
    );

    expect(await screen.findByText("Charmander")).toBeInTheDocument();
    expect(screen.getByText("Vulpix")).toBeInTheDocument();
  });

  it("handles server error in catalog and allows retry without reloading page", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ error: "fail" }, 500))
      .mockResolvedValueOnce(
        jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
      );

    renderApp("/catalog");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Не удалось загрузить данные/i);

    await user.click(screen.getByRole("button", { name: "Повторить" }));

    expect(await screen.findByText("Charmander")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not crash on unexpected API response format and keeps navigation working", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(jsonResponse({ unexpected: "shape" }))
    );

    renderApp("/catalog");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Не удалось загрузить данные/i
    );

    await user.click(screen.getByRole("link", { name: "Игра" }));
    expect(screen.getByRole("grid", { name: /Сетка 4 на 4/i })).toBeInTheDocument();
  });

  it("shows empty state when search matches nothing", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
    );

    renderApp("/catalog");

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

    renderApp("/catalog");

    fireDeferred.resolve(
      jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
    );
    expect(await screen.findByText("Charmander")).toBeInTheDocument();

    // User rapidly switches Water -> Grass
    await user.click(screen.getByRole("button", { name: "Вода" }));
    await user.click(screen.getByRole("button", { name: "Трава" }));

    // Grass resolves first
    grassDeferred.resolve(
      jsonResponse(makeTypeResponse([{ name: "bulbasaur", id: 1 }]))
    );
    expect(await screen.findByText("Bulbasaur")).toBeInTheDocument();

    // Water resolves later — must NOT overwrite Grass!
    let waterJsonPromise: Promise<unknown> | null = null;
    const waterResponse = jsonResponse(
      makeTypeResponse([{ name: "squirtle", id: 7 }])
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
          jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
        );
      }
      if (url.includes("/type/water")) {
        return Promise.resolve(
          jsonResponse(makeTypeResponse([{ name: "squirtle", id: 7 }]))
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { unmount } = renderApp("/catalog");

    const mascotBtn = await screen.findByRole("button", {
      name: /Выбрать талисманом Charmander/i,
    });
    await user.click(mascotBtn);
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
    renderApp("/catalog?type=water");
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
      jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
    );

    renderApp("/");

    expect(
      await screen.findByText(/Сохранённый талисман больше недоступен у партнёра/i)
    ).toBeInTheDocument();

    expect(screen.getByLabelText("Очки")).toHaveTextContent("128");
    expect(screen.getByLabelText("Рекорд")).toHaveTextContent("256");
  });

  it("persists theme setting and updates distant UI parts without prop drilling", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
      )
    );

    const { unmount } = renderApp("/");

    expect(screen.getByText(/Оформление: светлая тема/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Тёмная тема" }));

    expect(screen.getByText(/Оформление: тёмная тема/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Светлая тема" })
    ).toHaveAttribute("aria-pressed", "true");

    unmount();
    useSettingsStore.setState({ theme: "light" });

    // Re-mount verifies theme is restored from persistent storage regardless of JSON shape
    renderApp("/");
    expect(screen.getByText(/Оформление: тёмная тема/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Светлая тема" })
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("navigates between sections without reloading and keeps game state and active nav indicator", async () => {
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

    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
      )
    );

    renderApp("/");

    const gameNav = screen.getByRole("link", { name: "Игра" });
    const catalogNav = screen.getByRole("link", { name: "Коллекция" });
    expect(gameNav).toHaveAttribute("aria-current", "page");
    expect(catalogNav).not.toHaveAttribute("aria-current");

    await user.keyboard("{ArrowLeft}");
    expect(screen.getAllByRole("gridcell")[0]).toHaveTextContent("4");
    expect(screen.getByLabelText("Очки")).toHaveTextContent("4");

    await user.click(catalogNav);
    expect(catalogNav).toHaveAttribute("aria-current", "page");
    expect(gameNav).not.toHaveAttribute("aria-current");
    expect(await screen.findByText("Charmander")).toBeInTheDocument();

    await user.click(gameNav);
    expect(gameNav).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("gridcell")[0]).toHaveTextContent("4");
    expect(screen.getByLabelText("Очки")).toHaveTextContent("4");
  });

  it("renders direct catalog URL filters without overwriting user personal tile settings", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      PARTNER_REF_STORAGE_KEY,
      JSON.stringify({
        selectedType: "fire",
        selectedMascotId: null,
        selectedMascotType: null,
      })
    );

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/type/water")) {
        return Promise.resolve(
          jsonResponse(
            makeTypeResponse([
              { name: "squirtle", id: 7 },
              { name: "wartortle", id: 8 },
            ])
          )
        );
      }
      if (url.includes("/type/fire")) {
        return Promise.resolve(
          jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderApp("/catalog?type=water&q=squi");

    expect(screen.getByRole("button", { name: "Вода" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByLabelText("Поиск покемона")).toHaveValue("squi");
    expect(await screen.findByText("Squirtle")).toBeInTheDocument();
    expect(screen.queryByText("Wartortle")).not.toBeInTheDocument();

    // User's personal tile theme for 2048 remains Fire
    await user.click(screen.getByRole("link", { name: "Игра" }));
    expect(screen.getByText(/Стихия плиток:/i)).toHaveTextContent("Огонь");
  });

  it("loads concrete pokemon page by direct link and allows retry on temporary error", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((input) => {
        const url = String(input);
        if (url.includes("/type/")) {
          return Promise.resolve(
            jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
          );
        }
        return Promise.resolve(jsonResponse({ error: "fail" }, 500));
      });

    renderApp("/pokemon/25");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Не удалось загрузить данные/i
    );

    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/pokemon/25")) {
        return Promise.resolve(
          jsonResponse(
            makeDetailResponse({
              id: 25,
              name: "pikachu",
              types: ["electric"],
              height: 4,
              weight: 60,
            })
          )
        );
      }
      return Promise.resolve(
        jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
      );
    });

    await user.click(screen.getByRole("button", { name: "Повторить" }));

    expect(
      await screen.findByRole("heading", { name: "Pikachu" })
    ).toBeInTheDocument();
    expect(screen.getByText("#25")).toBeInTheDocument();
    expect(screen.getByText("Электро")).toBeInTheDocument();

    // Selecting mascot from detail page works even if pokemon is not in the active catalog list
    await user.click(
      screen.getByRole("button", { name: "Выбрать талисманом партии" })
    );
    expect(screen.getByText("Талисман партии: Pikachu")).toBeInTheDocument();
  });

  it("shows clear message for deleted/missing pokemon and allows navigation to working section", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/pokemon/99999")) {
        return Promise.resolve(jsonResponse({ error: "Not found" }, 404));
      }
      return Promise.resolve(
        jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
      );
    });

    renderApp("/pokemon/99999");

    expect(
      await screen.findByRole("heading", { name: /Покемон не найден/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/удалён у партнёра/i);

    await user.click(screen.getByRole("link", { name: "Открыть коллекцию" }));
    expect(await screen.findByText("Charmander")).toBeInTheDocument();
  });

  it("shows 404 page on unknown route with working links", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
      )
    );

    renderApp("/completely-unknown-page");

    expect(
      screen.getByRole("heading", { name: /Страница не найдена/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Перейти к игре 2048" }));
    expect(screen.getByRole("grid", { name: /Сетка 4 на 4/i })).toBeInTheDocument();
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
      jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
    );

    renderApp("/");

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
      jsonResponse(makeTypeResponse([{ name: "charmander", id: 4 }]))
    );

    renderApp("/");

    const goalInput = screen.getByLabelText("Новая цель");
    await user.type(goalInput, "Собрать 128");
    await user.click(screen.getByRole("button", { name: "Добавить" }));
    expect(screen.getByText("Собрать 128")).toBeInTheDocument();

    await user.type(goalInput, "Дойти до 512");
    goalInput.blur();

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByLabelText("Очки")).toHaveTextContent("4");

    await user.click(screen.getByRole("button", { name: "Новая игра" }));
    expect(screen.getByLabelText("Очки")).toHaveTextContent("0");

    expect(goalInput).toHaveValue("Дойти до 512");
    expect(screen.getByText("Собрать 128")).toBeInTheDocument();
  });
});
