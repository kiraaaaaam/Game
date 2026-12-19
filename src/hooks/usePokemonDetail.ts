import { useQuery } from "@tanstack/react-query";
import {
  fetchPokemonById,
  PokemonNotFoundError,
  type PokemonDetails,
} from "../api/pokemonApi";

export type DetailStatus = "loading" | "success" | "not_found" | "error";

export function usePokemonDetail(id: number | null) {
  const validId = id !== null && Number.isInteger(id) && id > 0 ? id : null;

  const query = useQuery({
    queryKey: ["pokemon-detail", validId],
    queryFn: ({ signal }) => fetchPokemonById(validId!, signal),
    enabled: validId !== null,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  let status: DetailStatus;
  if (validId === null) {
    status = "not_found";
  } else if (query.isPending || (query.isFetching && !query.data)) {
    status = "loading";
  } else if (query.isError) {
    status =
      query.error instanceof PokemonNotFoundError ? "not_found" : "error";
  } else {
    status = "success";
  }

  const errorMessage =
    query.isError && !(query.error instanceof PokemonNotFoundError)
      ? query.error instanceof Error
        ? query.error.message
        : "Не удалось загрузить данные от партнёра"
      : null;

  return {
    pokemon: (status === "success" ? query.data : null) as PokemonDetails | null,
    status,
    errorMessage,
    retry: () => {
      if (validId !== null) {
        void query.refetch();
      }
    },
  };
}
