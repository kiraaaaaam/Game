import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchPokemonByType,
  TILE_VALUES,
  type PokemonItem,
} from "../api/pokemonApi";
import { useGameStore } from "../store/gameStore";

export type LoadStatus = "loading" | "success" | "error";

export function usePokemonCollection() {
  const selectedType = useGameStore((s) => s.selectedType);
  const selectedMascotId = useGameStore((s) => s.selectedMascotId);

  const query = useQuery({
    queryKey: ["pokemon", selectedType],
    queryFn: ({ signal }) => fetchPokemonByType(selectedType, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  const status: LoadStatus = query.isPending
    ? "loading"
    : query.isError
      ? "error"
      : "success";

  const pokemonList = useMemo(
    () => (status === "success" ? (query.data ?? []) : []),
    [status, query.data]
  );

  const errorMessage = query.isError
    ? query.error instanceof Error
      ? query.error.message
      : "Не удалось загрузить данные от партнёра"
    : null;

  const activeMascot = useMemo(() => {
    if (selectedMascotId === null || status !== "success") {
      return null;
    }
    return pokemonList.find((item) => item.id === selectedMascotId) ?? null;
  }, [selectedMascotId, pokemonList, status]);

  const mascotMissing =
    selectedMascotId !== null && status === "success" && activeMascot === null;

  const tilePokemonMap = useMemo(() => {
    const map = new Map<number, PokemonItem>();
    TILE_VALUES.forEach((value, idx) => {
      const item = pokemonList[idx];
      if (item) {
        map.set(value, item);
      }
    });
    return map;
  }, [pokemonList]);

  return {
    pokemonList,
    status,
    errorMessage,
    retry: () => {
      void query.refetch();
    },
    activeMascot,
    mascotMissing,
    tilePokemonMap,
  };
}
