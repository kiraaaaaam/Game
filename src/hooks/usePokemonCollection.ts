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
  const selectedMascotType = useGameStore((s) => s.selectedMascotType);

  const query = useQuery({
    queryKey: ["pokemon", selectedType],
    queryFn: ({ signal }) => fetchPokemonByType(selectedType, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  const mascotType = selectedMascotType ?? selectedType;
  const needsSeparateMascotQuery =
    selectedMascotId !== null && mascotType !== selectedType;

  const mascotQuery = useQuery({
    queryKey: ["pokemon", mascotType],
    queryFn: ({ signal }) => fetchPokemonByType(mascotType, signal),
    enabled: needsSeparateMascotQuery,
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

  const mascotSourceQuery = needsSeparateMascotQuery ? mascotQuery : query;
  const mascotStatus: LoadStatus = mascotSourceQuery.isPending
    ? "loading"
    : mascotSourceQuery.isError
      ? "error"
      : "success";

  const activeMascot = useMemo(() => {
    if (selectedMascotId === null || mascotStatus !== "success") {
      return null;
    }
    const sourceList = mascotSourceQuery.data ?? [];
    return sourceList.find((item) => item.id === selectedMascotId) ?? null;
  }, [selectedMascotId, mascotStatus, mascotSourceQuery.data]);

  const mascotMissing =
    selectedMascotId !== null &&
    mascotStatus === "success" &&
    activeMascot === null;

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
      if (needsSeparateMascotQuery && mascotQuery.isError) {
        void mascotQuery.refetch();
      }
    },
    activeMascot,
    mascotMissing,
    tilePokemonMap,
  };
}
