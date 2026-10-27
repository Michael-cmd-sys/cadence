import logo from "../assets/logo.svg";
import { invoke } from "@tauri-apps/api/core";
import { createSignal } from "solid-js";
import { createTimerStore } from "../timer";
import "../App.css";

function Home() {
  const [greetMsg, setGreetMsg] = createSignal("");
  const [name, setName] = createSignal("");
  const timer = createTimerStore();

  async function greet() {
    // Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
    setGreetMsg(await invoke("greet", { name: name() }));
  }

  return (
    <main class="container">
      <h1>Cadence</h1>
      <span>The app made to help your cadence on the work you value most.</span>

      <section class="timer-panel">
        <div class="timer-display">{timer.label()}</div>
        <div class="timer-status">Status: {timer.status()}</div>
        <div class="row timer-controls">
          <button
            onClick={() => void timer.start()}
            disabled={timer.status() === "running"}
          >
            Start
          </button>
          <button
            onClick={() =>
              void (timer.status() === "running"
                ? timer.pause()
                : timer.start())
            }
          >
            {timer.status() === "running" ? "Pause" : "Continue"}
          </button>
          <button onClick={() => void timer.stop()}>Stop</button>
          <button onClick={() => void timer.reset()}>Reset</button>
        </div>
        <p class="hint">
          The floating pill mirrors this timer — pause / continue / stop from
          either window.
        </p>
      </section>

      <div class="row">
        <a href="https://vite.dev" target="_blank">
          <img src="/vite.svg" class="logo vite" alt="Vite logo" />
        </a>
        <a href="https://tauri.app" target="_blank">
          <img src="/tauri.svg" class="logo tauri" alt="Tauri logo" />
        </a>
        <a href="https://solidjs.com" target="_blank">
          <img src={logo} class="logo solid" alt="Solid logo" />
        </a>
      </div>

      <form
        class="row"
        onSubmit={(e) => {
          e.preventDefault();
          greet();
        }}
      >
        <input
          id="greet-input"
          name="greet-input"
          onChange={(e) => setName(e.currentTarget.value)}
          placeholder="Enter a name..."
        />
        <button type="submit">Greet</button>
      </form>
      <p>{greetMsg()}</p>
    </main>
  );
}

export default Home;
