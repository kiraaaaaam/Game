import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchPokemonById,
  fetchPokemonByType,
  PokemonNotFoundError,
  TILE_VALUES,
  type PokemonItem,
} from "../api/pokemonApi";
import { useGameStore } from "../store/gameStore";

export type LoadStatus = "loading" | "success" | "error";

export function useActiveMascot() {
  const selectedMascotId = useGameStore((s) => s.selectedMascotId);
  const selectedMascotType = useGameStore((s) => s.selectedMascotType);

  const needsTypeQuery =
    selectedMascotId !== null && selectedMascotType !== null;
  const needsDetailQuery =
    selectedMascotId !== null && selectedMascotType === null;

  const mascotTypeQuery = useQuery({
    queryKey: ["pokemon", selectedMascotType],
    queryFn: ({ signal }) => fetchPokemonByType(selectedMascotType!, signal),
    enabled: needsTypeQuery,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  const mascotDetailQuery = useQuery({
    queryKey: ["pokemon-detail", selectedMascotId],
    queryFn: ({ signal }) => fetchPokemonById(selectedMascotId!, signal),
    enabled: needsDetailQuery,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  const { activeMascot, mascotMissing } = useMemo(() => {
    if (selectedMascotId === null) {
      return { activeMascot: null, mascotMissing: false };
    }

    if (needsDetailQuery) {
      if (mascotDetailQuery.isPending) {
        return { activeMascot: null, mascotMissing: false };
      }
      if (mascotDetailQuery.isError) {
        return {
          activeMascot: null,
          mascotMissing:
            mascotDetailQuery.error instanceof PokemonNotFoundError,
        };
      }
      const d = mascotDetailQuery.data;
      return d
        ? {
            activeMascot: { id: d.id, name: d.name, spriteUrl: d.spriteUrl },
            mascotMissing: false,
          }
        : { activeMascot: null, mascotMissing: true };
    }

    if (mascotTypeQuery.isPending || mascotTypeQuery.isError) {
      return { activeMascot: null, mascotMissing: false };
    }

    const found =
      (mascotTypeQuery.data ?? []).find((item) => item.id === selectedMascotId) ??
      null;
    return {
      activeMascot: found,
      mascotMissing: found === null,
    };
  }, [
    selectedMascotId,
    needsDetailQuery,
    mascotDetailQuery.isPending,
    mascotDetailQuery.isError,
    mascotDetailQuery.error,
    mascotDetailQuery.data,
    mascotTypeQuery.isPending,
    mascotTypeQuery.isError,
    mascotTypeQuery.data,
  ]);

  return {
    activeMascot,
    mascotMissing,
    retryMascot: () => {
      if (needsTypeQuery && mascotTypeQuery.isError) {
        void mascotTypeQuery.refetch();
      }
      if (needsDetailQuery && mascotDetailQuery.isError) {
        void mascotDetailQuery.refetch();
      }
    },
  };
}

export function usePokemonCollection(overrideType?: string) {
  const storeSelectedType = useGameStore((s) => s.selectedType);
  const activeType = overrideType ?? storeSelectedType;

  const query = useQuery({
    queryKey: ["pokemon", activeType],
    queryFn: ({ signal }) => fetchPokemonByType(activeType, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  const { activeMascot, mascotMissing, retryMascot } = useActiveMascot();

  const status: LoadStatus =
    query.isPending || (query.isFetching && !query.data)
      ? "loading"
      : query.isError
        ? "error"
        : "success";

  const isNotFound =
    query.isError && query.error instanceof PokemonNotFoundError;

  const pokemonList = useMemo(
    () => (status === "success" ? (query.data ?? []) : []),
    [status, query.data]
  );

  const errorMessage = query.isError
    ? query.error instanceof Error
      ? query.error.message
      : "Не удалось загрузить данные от партнёра"
    : null;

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
    isNotFound,
    errorMessage,
    retry: () => {
      void query.refetch();
      retryMascot();
    },
    activeMascot,
    mascotMissing,
    tilePokemonMap,
  };
}
