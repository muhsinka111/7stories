import "@fontsource/fraunces/600.css";
import "@fontsource/fraunces/700.css";
import "./seven.css";

import { videoModels } from "@/lib/rates";

// The models just added, named in the bar above the header.
const fresh = Object.values(videoModels).filter((m) => m.fresh).map((m) => m.label);
const list = (names: string[]) =>
  names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names.at(-1);

export function SiteHeader() {
  return (
    <>
    {fresh.length > 0 && (
      <a className="sxNews" href="/#models">
        <b>New</b>
        <span>{list(fresh)} are here.</span>
        <em>See the models →</em>
      </a>
    )}
    <header className="sxTop">
      <a className="sxBrand" href="/" aria-label="7Stories home">
        <img src="/logo.svg" width="124" height="34" alt="7Stories" />
      </a>
      <nav className="sxNav">
        <a href="/#rows">Films</a>
        <a href="/models">Models</a>
        <a href="/#how">How it works</a>
        <a href="/tutorials/first-movie">Tutorial</a>
        <a href="/credits">Pricing</a>
        <a href="/#story">Our story</a>
      </nav>
      <div className="sxTopActions">
        <a className="sxLink" href="/dashboard">My studio</a>
        <a className="sxBtn sxBtnSm" href="/dashboard?create=video">Make a movie</a>
      </div>
    </header>
    </>
  );
}
export function SiteFooter() {
  return (
    <footer className="sxFoot">
      <div className="sxFootTop">
        <div className="sxFootBrand">
          <img src="/logo.svg" width="142" height="39" alt="7Stories" />
          <p>Turn any idea into a cinematic movie. One studio, one simple product: buy minutes, make movies.</p>
          <a className="sxBtn" href="/dashboard?create=video">Make a movie</a>
        </div>
        <nav>
          <b>Studio</b>
          <a href="/dashboard?create=video">Make a movie</a>
          <a href="/credits">Buy minutes</a>
          <a href="/dashboard">My studio</a>
          <a href="/login">Log in</a>
          <a href="/signup">Create account</a>
        </nav>
        <nav>
          <b>Make</b>
          <a href="/ai-movie-maker">AI movie maker</a>
          <a href="/story-to-video">Story to video</a>
          <a href="/photo-to-video">Photo to video</a>
          <a href="/models">AI video models</a>
        </nav>
        <nav>
          <b>Watch</b>
          <a href="/movies">All films</a>
          <a href="/#row-action">Action</a>
          <a href="/#row-drama">Drama</a>
          <a href="/#row-fantasy">Fantasy</a>
          <a href="/#row-comedy">Comedy</a>
        </nav>
        <nav>
          <b>Learn</b>
          <a href="/tutorials/first-movie">Your first movie</a>
          <a href="/tutorials">Tutorials</a>
          <a href="/docs">Docs</a>
          <a href="/faq">FAQ</a>
        </nav>
        <nav>
          <b>Company</b>
          <a href="/#story">Our story</a>
          <a href="/terms">Terms</a>
          <a href="/privacy">Privacy</a>
        </nav>
      </div>
      <div className="sxFootBottom">
        <span>© {new Date().getFullYear()} 7Stories. All rights reserved.</span>
        <span>Films shown were made by the credited creators.</span>
      </div>
    </footer>
  );
}
