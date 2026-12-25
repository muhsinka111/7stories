import { permanentRedirect } from "next/navigation";

// The Christmas offer ended on December 25, 2026. Old links and search results
// for /christmas go to the photo to video page, which makes the same kind of movie.
export default function Christmas() {
  permanentRedirect("/photo-to-video");
}
