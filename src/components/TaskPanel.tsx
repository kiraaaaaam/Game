import type { FormEvent } from "react";
import { useGameStore } from "../store/gameStore";
import { useSettingsStore } from "../store/settingsStore";

export function TaskPanel() {
  const tasks = useGameStore((s) => s.gameState.tasks);
  const taskDraft = useGameStore((s) => s.gameState.taskDraft);
  const updateTaskDraft = useGameStore((s) => s.updateTaskDraft);
  const addTask = useGameStore((s) => s.addTask);
  const removeTask = useGameStore((s) => s.removeTask);
  const theme = useSettingsStore((s) => s.theme);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addTask();
  }

  return (
    <section
      className={`task-panel task-panel--${theme}`}
      aria-labelledby="tasks-title"
    >
      <h2 id="tasks-title">Мои цели</h2>
      <form className="task-panel__form" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="task-input">
          Новая цель
        </label>
        <input
          id="task-input"
          name="task"
          type="text"
          maxLength={80}
          placeholder="Например, собрать плитку 128"
          autoComplete="off"
          value={taskDraft}
          onChange={(event) => updateTaskDraft(event.target.value)}
        />
        <button type="submit">Добавить</button>
      </form>
      <ul className="task-list" aria-live="polite">
        {tasks.map((task) => (
          <li key={task.id}>
            <span>{task.text}</span>
            <button
              type="button"
              aria-label={`Удалить цель: ${task.text}`}
              onClick={() => removeTask(task.id)}
            >
              Удалить
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
