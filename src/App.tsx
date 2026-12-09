import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Footer } from "./components/Footer";
import { GameBoard } from "./components/GameBoard";
import { Header } from "./components/Header";
import { PokemonPanel } from "./components/PokemonPanel";
import { TaskPanel } from "./components/TaskPanel";
import "./App.css";

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
    },
  });
}

export function App() {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <main className="page">
        <Header />
        <GameBoard />
        <TaskPanel />
        <PokemonPanel />
        <Footer />
      </main>
    </QueryClientProvider>
  );
}

export default App;
