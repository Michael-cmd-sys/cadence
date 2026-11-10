import { paths } from "../paths";

function NotFound() {
  return (
    <section>
      <h1 class="text-[15px] font-semibold text-ink">That page doesn't exist.</h1>
      <a
        href={paths.today}
        class="mt-3 inline-block text-[13px] text-accent transition-colors duration-150 hover:text-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim"
      >
        Back to Today
      </a>
    </section>
  );
}

export default NotFound;
