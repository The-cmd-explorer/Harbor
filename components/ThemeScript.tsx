import { THEME_STORAGE_KEY } from "@/components/ThemeProvider";

// Runs before first paint so a dark-mode visitor never sees a white flash.
// Kept deliberately tiny and dependency-free — it is inlined into <head>.
const script = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY
)});var d=t==="dark"||((!t||t==="system")&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export default function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
