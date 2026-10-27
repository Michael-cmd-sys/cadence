import { paths } from "../router";

function NotFound() {
  return (
    <main class="container">
      <h1>404</h1>
      <p>That page doesn't exist.</p>
      <p>
        <a href={paths()}>Back home</a>
      </p>
    </main>
  );
}

export default NotFound;
