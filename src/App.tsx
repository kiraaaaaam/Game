import { Footer } from "./components/Footer";
import { GameBoard } from "./components/GameBoard";
import { Header } from "./components/Header";
import { PokemonPanel } from "./components/PokemonPanel";
import { TaskPanel } from "./components/TaskPanel";
import { GameProvider } from "./context/GameContext";
import { SettingsProvider } from "./context/SettingsContext";
import "./App.css";

export function App() {
  return (
    <SettingsProvider>
      <GameProvider>
        <main className="page">
          <Header />
          <GameBoard />
          <TaskPanel />
          <PokemonPanel />
          <Footer />
        </main>
      </GameProvider>
    </SettingsProvider>
  );
}

export default App;
