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

export function usePokemonCollection(overrideType?: string) {
  const storeSelectedType = useGameStore((s) => s.selectedType);
  const selectedMascotId = useGameStore((s) => s.selectedMascotId);
  const selectedMascotType = useGameStore((s) => s.selectedMascotType);

  const activeType = overrideType ?? storeSelectedType;

  const query = useQuery({
    queryKey: ["pokemon", activeType],
    queryFn: ({ signal }) => fetchPokemonByType(activeType, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  const needsSeparateTypeQuery =
    selectedMascotId !== null &&
    selectedMascotType !== null &&
    selectedMascotType !== activeType;

  const needsDetailMascotQuery =
    selectedMascotId !== null && selectedMascotType === null;

  const mascotTypeQuery = useQuery({
    queryKey: ["pokemon", selectedMascotType],
    queryFn: ({ signal }) => fetchPokemonByType(selectedMascotType!, signal),
    enabled: needsSeparateTypeQuery,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  const mascotDetailQuery = useQuery({
    queryKey: ["pokemon-detail", selectedMascotId],
    queryFn: ({ signal }) => fetchPokemonById(selectedMascotId!, signal),
    enabled: needsDetailMascotQuery,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  const status: LoadStatus = query.isPending
    ? "loading"
    : query.isError
      ? "error"
      : "success";

  const isNotFound = query.isError && query.error instanceof PokemonNotFoundError;

  const pokemonList = useMemo(
    () => (status === "success" ? (query.data ?? []) : []),
    [status, query.data]
  );

  const errorMessage = query.isError
    ? query.error instanceof Error
      ? query.error.message
      : "Не удалось загрузить данные от партнёра"
    : null;

  const { activeMascot, mascotMissing } = useMemo(() => {
    if (selectedMascotId === null) {
      return { activeMascot: null, mascotMissing: false };
    }

    if (needsDetailMascotQuery) {
      if (mascotDetailQuery.isPending) {
        return { activeMascot: null, mascotMissing: false };
      }
      if (mascotDetailQuery.isError) {
        return {
          activeMascot: null,
          mascotMissing: mascotDetailQuery.error instanceof PokemonNotFoundError,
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

    const sourceQuery = needsSeparateTypeQuery ? mascotTypeQuery : query;
    if (sourceQuery.isPending || sourceQuery.isError) {
      return { activeMascot: null, mascotMissing: false };
    }

    const found =
      (sourceQuery.data ?? []).find((item) => item.id === selectedMascotId) ??
      null;
    return {
      activeMascot: found,
      mascotMissing: found === null,
    };
  }, [
    selectedMascotId,
    needsDetailMascotQuery,
    mascotDetailQuery.isPending,
    mascotDetailQuery.isError,
    mascotDetailQuery.error,
    mascotDetailQuery.data,
    needsSeparateTypeQuery,
    mascotTypeQuery,
    query,
  ]);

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
      if (needsSeparateTypeQuery && mascotTypeQuery.isError) {
        void mascotTypeQuery.refetch();
      }
      if (needsDetailMascotQuery && mascotDetailQuery.isError) {
        void mascotDetailQuery.refetch();
      }
    },
    activeMascot,
    mascotMissing,
    tilePokemonMap,
  };
}
