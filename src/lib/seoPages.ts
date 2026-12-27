// Copy for the search landing pages: one page per video model (/models/<slug>)
// and a few use-case pages. Facts come from videoModels in rates.ts; prices are
// always computed from quote(), never typed here.
import { videoModels, qualities, quote, usd } from "./rates";
import { modelSlugs } from "./modelSlugs";
export { modelHref } from "./modelSlugs";

export type ModelPage = {
  key: string;
  slug: string;
  maker: string;
  // Page title (before " | 7Stories") and meta description.
  title: string;
  description: string;
  intro: string[];
  goodFor: [string, string][];
  tip: string;
  sound: boolean;
};

const page = (p: ModelPage) => ({ ...p, slug: modelSlugs[p.key] ?? p.slug });
export const modelPages: ModelPage[] = [
  page({
    key: "happywan",
    slug: "happywan",
    maker: "Alibaba Cloud",
    title: "HappyWan AI Video Generator: Movies From Your Photos",
    description:
      "Make movies with HappyWan by Alibaba Cloud on 7Stories: films up to 10 minutes, your own cast from photos, voices and sound, in 480p, 720p or 1080p.",
    intro: [
      "HappyWan is the model behind most movies made on 7Stories. It is built by Alibaba Cloud and handles every kind of story, from a 10-second birthday clip to a film of up to ten minutes.",
      "It is also the model that works with your own material: upload photos of people, pets, places or products and they become the cast of your film. You can add a voice or a starting frame, and the studio plans the scenes for you.",
    ],
    goodFor: [
      ["Family movies", "Turn family photos into a short film for a birthday, wedding or holiday."],
      ["Longer films", "Stories of several minutes, planned scene by scene, each starting where the last ended."],
      ["Your own cast", "Faces, pets and products from your photos stay recognizable on screen."],
    ],
    tip: "Choose HappyWan Prime in the studio when you want the same quality rendered faster.",
    sound: true,
  }),
  page({
    key: "kling45",
    slug: "kling-4-5-preview",
    maker: "Kuaishou",
    title: "Kling 4.5 Preview AI Video Generator: 45-Second Scenes in One Take",
    description:
      "Make movies with Kling 4.5 Preview by Kuaishou on 7Stories: scenes of up to 45 seconds in one take, in 480p or 1080p, with music and sound. See the price before you make it.",
    intro: [
      "Kling 4.5 Preview is the newest Kling model. It films a whole scene of up to 45 seconds in a single take, so the action, camera moves and cuts flow together instead of being stitched from short clips.",
      "Choose it for scenes with a clear chain of events, fast action or a long camera move. Kling adds music and sound to the scene itself.",
    ],
    goodFor: [
      ["Long scenes", "Up to 45 seconds of one continuous scene."],
      ["Action", "Fights, chases and fast camera moves that stay coherent."],
      ["Cause and effect", "Events that follow each other the way they would in real life."],
    ],
    tip: "Describe the scene from start to finish in order, including where the camera moves or cuts.",
    sound: true,
  }),
  page({
    key: "wan3",
    slug: "wan-3",
    maker: "Alibaba",
    title: "Wan 3.0 AI Video Generator: 30-Second Scenes With Sound",
    description:
      "Make movies with Alibaba Wan 3.0 on 7Stories: 30-second scenes with sound in 480p, 720p or 1080p, at the lowest price per second on the site.",
    intro: [
      "Wan 3.0 is Alibaba's newest video model. It films scenes of up to 30 seconds with sound and dialogue, in up to 1080p.",
      "It is the best value on 7Stories: choose it when you want longer scenes with sound without a big budget.",
    ],
    goodFor: [
      ["Story scenes", "30-second scenes with dialogue and sound."],
      ["Social videos", "Low-cost clips in any frame, tall or wide."],
      ["Drafts", "Try an idea in 480p before making it in 1080p."],
    ],
    tip: "Put spoken lines in quotes and say who speaks them.",
    sound: true,
  }),
  page({
    key: "cinema",
    slug: "cinema-studio-4",
    maker: "Higgsfield",
    title: "Cinema Studio 4.0 by Higgsfield: Film-Look AI Video",
    description:
      "Make film-look scenes with Higgsfield Cinema Studio 4.0 on 7Stories: real camera moves, lenses, lighting and eras, 30-second shots with sound in 480p or 720p.",
    intro: [
      "Cinema Studio 4.0 is Higgsfield's own film model. It directs each shot for you, choosing the camera move, lens, lighting, color and era that suit the scene.",
      "Choose it when the look matters most: a noir scene on 35mm film, an 80s music video or an epic drone shot.",
    ],
    goodFor: [
      ["Film looks", "Scenes that look shot on a real camera and lens."],
      ["Period pieces", "Stories set in the 60s, 80s, 90s or today."],
      ["Trailers", "Dramatic shots with strong camera moves and sound."],
    ],
    tip: "Name the genre, era and camera move you want, such as a 1980s noir with a slow dolly in.",
    sound: true,
  }),
  page({
    key: "seedance26",
    slug: "seedance-2-6",
    maker: "ByteDance",
    title: "Seedance 2.6 AI Video Generator With Sound and Lip Sync",
    description:
      "Create cinematic movies with ByteDance Seedance 2.6 on 7Stories: 30-second shots in 720p or 1080p with sound and lip-synced speech. See the price before you make it.",
    intro: [
      "Seedance 2.6 is ByteDance's newest video model and one of the most cinematic you can use today. It films shots of up to 30 seconds with sound, and characters speak with lip-synced dialogue.",
      "On 7Stories you write the idea in plain words, choose Seedance 2.6 and a quality, and see the exact price before anything is made. Movies of up to two minutes are joined from several shots.",
    ],
    goodFor: [
      ["Cinematic scenes", "Dramatic lighting, camera moves and film-like color."],
      ["Talking characters", "Dialogue with lip sync, so people on screen actually speak."],
      ["Trailers and openers", "Short, high-impact moments that look like a big production."],
    ],
    tip: "Seedance 2.6 is priced per second, so start with a 10-second shot to test your idea, then make the longer cut.",
    sound: true,
  }),
  page({
    key: "muse",
    slug: "muse-video-2",
    maker: "Meta",
    title: "Muse Video 2 by Meta: Low-Cost AI Videos With Sound",
    description:
      "Make lively AI videos with sound using Meta Muse Video 2 on 7Stories. 30-second shots in 720p at one of the lowest prices per second.",
    intro: [
      "Muse Video 2 is Meta's text-to-video model. It makes lively 720p scenes with sound in shots of up to 30 seconds, at one of the lowest prices per second on 7Stories.",
      "It is a good first choice when you want to try several versions of an idea without spending much, or when a story needs energy more than Full HD detail.",
    ],
    goodFor: [
      ["Social videos", "Upbeat clips for Reels, Shorts and TikTok."],
      ["Trying ideas", "Make a few versions of a scene and keep the best one."],
      ["Everyday moments", "Friends, pets, food and travel scenes with natural sound."],
    ],
    tip: "Describe what we should hear as well as what we see, for example the crowd, the music or the rain.",
    sound: true,
  }),
  page({
    key: "magi",
    slug: "magi-2",
    maker: "Sand AI",
    title: "Magi 2 AI Video Generator: Long Full HD Takes With Dialogue",
    description:
      "Use Sand AI Magi 2 on 7Stories for long 1080p takes with dialogue, lip sync and music. Shots up to 30 seconds, movies up to 2 minutes.",
    intro: [
      "Magi 2 from Sand AI is made for long, continuous takes in Full HD. Its shots run up to 30 seconds and can carry dialogue with lip sync and music.",
      "That makes it a strong pick for scenes that should feel like one unbroken camera move: a walk through a city, a conversation at a table, a reveal that builds.",
    ],
    goodFor: [
      ["One-take scenes", "Long camera moves without cuts."],
      ["Dialogue", "Characters talk with lip sync over 1080p footage."],
      ["Music moments", "Scenes timed to music, such as a dance or a montage."],
    ],
    tip: "Write the scene as one continuous action from start to end, and Magi 2 will keep it in a single take.",
    sound: true,
  }),
  page({
    key: "seedance",
    slug: "seedance-2",
    maker: "ByteDance",
    title: "Seedance 2.0 AI Video Generator for Action and Music Videos",
    description:
      "Make multi-shot cinematic action and music videos with ByteDance Seedance 2.0 on 7Stories. 15-second shots in 480p, 720p or 1080p.",
    intro: [
      "Seedance 2.0 is ByteDance's multi-shot video model. It is known for fast, cinematic action and for cutting between shots the way an editor would.",
      "It films shots of up to 15 seconds in 480p, 720p or 1080p, and 7Stories joins them into movies of up to two minutes.",
    ],
    goodFor: [
      ["Action scenes", "Chases, fights and stunts with dynamic camera work."],
      ["Music videos", "Several shots cut together to a beat."],
      ["Ads", "Quick product moments with a cinematic finish."],
    ],
    tip: "Name the shots you want in order, such as wide shot, close-up, then slow motion, to get a planned sequence.",
    sound: false,
  }),
  page({
    key: "kling",
    slug: "kling-3",
    maker: "Kuaishou",
    title: "Kling 3 AI Video Generator: Realistic Motion and Physics",
    description:
      "Create realistic AI videos with Kling 3 by Kuaishou on 7Stories: lifelike motion, physics and 3D anatomy in 15-second shots up to 1080p.",
    intro: [
      "Kling 3 from Kuaishou is a favorite for realism. Bodies move naturally, objects fall and bounce the way they should, and 3D detail holds up close.",
      "On 7Stories it is also the model we suggest for science and medical explainers, such as a journey inside the human body, because of how well it handles realistic anatomy.",
    ],
    goodFor: [
      ["Realistic people", "Natural walking, running and gestures."],
      ["Science explainers", "Realistic 3D organs, cells and machines."],
      ["Sports and stunts", "Motion that follows real physics."],
    ],
    tip: "Kling 3 costs the same per second at every quality, so choose 1080p.",
    sound: false,
  }),
  page({
    key: "pixverse",
    slug: "pixverse-v7",
    maker: "PixVerse",
    title: "PixVerse V7 AI Video Generator for Anime and 3D Animation",
    description:
      "Make anime, 3D animation and stylized AI videos with PixVerse V7 on 7Stories. Shots up to 60 seconds in 480p, 720p or 1080p.",
    intro: [
      "PixVerse V7 is the model for stylized looks. Anime, 3D animation, comic and claymation styles come out clean and consistent.",
      "It also makes the longest single shots on 7Stories, up to 60 seconds, so an animated scene can play out without a cut.",
    ],
    goodFor: [
      ["Anime", "Hand-drawn anime looks, from action to slice of life."],
      ["3D animation", "Stylized characters and worlds."],
      ["Stylized stories", "Comic book, claymation and painterly looks."],
    ],
    tip: "Name the style in your first sentence, for example \"anime style\" or \"claymation\".",
    sound: false,
  }),
  page({
    key: "hailuo",
    slug: "hailuo-h3",
    maker: "MiniMax",
    title: "Hailuo H3 by MiniMax: AI Cartoon and Pixar-Style Videos",
    description:
      "Create family cartoons and Pixar-style animation with MiniMax Hailuo H3 on 7Stories. 10-second shots in 480p or 720p.",
    intro: [
      "Hailuo H3 from MiniMax draws clean, colorful cartoons. In our tests it made the best 2D and Pixar-style animation from words alone.",
      "It is the model 7Stories suggests for bedtime stories, kids' adventures and animated birthday greetings.",
    ],
    goodFor: [
      ["Kids' stories", "Bedtime stories and fairy tales in a cartoon style."],
      ["Pixar-style animation", "Rounded, friendly 3D characters."],
      ["Animated greetings", "Birthday and holiday cards that move."],
    ],
    tip: "Keep each shot to one simple action; Hailuo H3 films 10-second shots and 7Stories joins them.",
    sound: false,
  }),
  page({
    key: "grok",
    slug: "grok-imagine",
    maker: "xAI",
    title: "Grok Imagine Video by xAI: Quick AI Clips for Social Media",
    description:
      "Make quick, punchy AI video clips with xAI Grok Imagine on 7Stories. 10-second shots in 480p or 720p at a low price.",
    intro: [
      "Grok Imagine is xAI's video model. It is quick and inexpensive, and it suits short, punchy clips more than long stories.",
      "Use it for memes, reactions and quick social posts where speed and price matter more than Full HD.",
    ],
    goodFor: [
      ["Social clips", "Short, attention-grabbing videos."],
      ["Memes and jokes", "Funny moments with a clear punchline."],
      ["Quick tests", "A fast first look at an idea."],
    ],
    tip: "Short prompts work best: one subject, one action, one setting.",
    sound: false,
  }),
  page({
    key: "ltx",
    slug: "ltx-2-5",
    maker: "Lightricks",
    title: "LTX-2.5 Fast by Lightricks: Low-Cost Full HD AI Video",
    description:
      "Make Full HD AI videos for less with Lightricks LTX-2.5 Fast on 7Stories. 1080p shots up to 10 seconds, great for products and portraits.",
    intro: [
      "LTX-2.5 Fast from Lightricks gives you 1080p at a value price. It films shots of up to 10 seconds and is especially good with products and portraits.",
      "Choose it when you need Full HD on a budget, such as a set of product videos for a shop or a series of portrait shots.",
    ],
    goodFor: [
      ["Product videos", "Clean Full HD shots of your product."],
      ["Portraits", "Close, detailed shots of a person."],
      ["Video series", "Many clips at a steady, low cost."],
    ],
    tip: "LTX-2.5 Fast films shots of 6, 8 or 10 seconds, so those are the natural choices.",
    sound: false,
  }),
];
export const modelPageByKey = Object.fromEntries(modelPages.map((p) => [p.key, p]));
export const modelPageBySlug = Object.fromEntries(modelPages.map((p) => [p.slug, p]));

// Regular price of a movie of this length at each quality the model offers.
export function modelPrices(key: string, seconds: number) {
  const m = videoModels[key];
  return qualities
    .map((q, i) => [q, m.rates[i]] as const)
    .filter(([, r]) => r != null)
    .filter(() => seconds >= m.min && seconds <= m.max)
    .map(([q]) => [
      q,
      usd(quote({ assetMode: "video", model: "direct", videoModel: key, resolution: q, duration: seconds }, {}).full),
    ] as [string, string]);
}

export type UseCase = {
  path: string;
  title: string;
  description: string;
  kicker: string;
  h1: string;
  lede: string;
  sections: { h2: string; body: string[] }[];
  steps: [string, string][];
  faq: [string, string][];
  // Film genres or tags to show as examples.
  films: string[];
  related: string[];
};

export const useCases: UseCase[] = [
  {
    path: "/ai-movie-maker",
    title: "AI Movie Maker: Turn Any Idea Into a Movie With Sound",
    description:
      "7Stories is an AI movie maker: write a few lines, add your cast and get a cinematic movie with sound. Choose from " + modelPages.length + " video models and see the price first.",
    kicker: "AI movie maker",
    h1: "Make a real movie from a few lines of text",
    lede:
      "7Stories is an AI movie maker for people with a story and no film crew. Describe your idea, add photos of your cast, and get a cinematic movie with camera moves, lighting and sound.",
    sections: [
      {
        h2: "What you can make",
        body: [
          "Short films, trailers, music videos, ads, family movies and bedtime stories. A movie can be a 10-second moment or a film of up to ten minutes, planned scene by scene.",
          "Every film on our home page started the same way: a few lines of text. Watch them for ideas, then press Make a movie like this to start from the same idea.",
        ],
      },
      {
        h2: "Choose the model that fits your story",
        body: [
          "7Stories gives you the leading AI video models in one studio: HappyWan, Seedance 2.6, Muse Video 2, Magi 2, Kling 3, PixVerse V7, Hailuo H3 and more. If you do not know which to pick, the studio suggests one from your story.",
          "You see the price of your movie before you make it, and you only pay for the movies you make. There is no subscription.",
        ],
      },
    ],
    steps: [
      ["Write your idea", "A few sentences are enough. The studio helps you turn them into scenes."],
      ["Add your cast", "Upload photos of people, pets, places or products to put them on screen."],
      ["Make and download", "See the price, make the movie and download it in up to 1080p."],
    ],
    faq: [
      ["Do I need video editing skills?", "No. You describe the movie in words and 7Stories films, edits and adds sound for you."],
      ["How long can my movie be?", "From 2 seconds up to 10 minutes with HappyWan, or up to 2 minutes with the other models."],
      ["How much does a movie cost?", "It depends on the model, length and quality, and the studio shows the exact price before you make it."],
      ["Can I use my own photos?", "Yes. Photos of people, pets, places or products can star in your movie."],
    ],
    films: ["Drama", "Action", "Fantasy"],
    related: ["/story-to-video", "/photo-to-video", "/models"],
  },
  {
    path: "/story-to-video",
    title: "Story to Video: Turn a Written Story Into an AI Movie",
    description:
      "Paste your story and 7Stories turns it into a movie with scenes, camera moves and sound. Turn bedtime stories, scripts and short stories into video with AI.",
    kicker: "Story to video",
    h1: "Turn your written story into a movie",
    lede:
      "Paste a short story, a script or a bedtime tale. 7Stories splits it into scenes, films each one with AI and joins them into a movie with sound.",
    sections: [
      {
        h2: "From pages to scenes",
        body: [
          "The studio reads your story and plans it as scenes, one paragraph for each take: who is in it, where it happens and what the camera sees. Then it films them in order.",
          "Longer stories become longer films. With HappyWan a movie can run up to ten minutes, and each new scene starts from the last frame of the one before, so the story flows.",
        ],
      },
      {
        h2: "Stories that work well",
        body: [
          "Bedtime stories for your kids, fairy tales, short stories you wrote, scenes from a script, a brand story for your business, or a story about how two people met.",
          "Want your family in the story? Add their photos and they play the main roles.",
        ],
      },
    ],
    steps: [
      ["Paste your story", "Any length; the studio plans it as scenes."],
      ["Choose length and model", "Pick how long the movie runs and which AI model films it."],
      ["Get your movie", "See the price, make it and download it."],
    ],
    faq: [
      ["Can I paste a whole script?", "Yes. The studio turns it into scenes; for long scripts choose a longer movie length."],
      ["Will the characters look the same in every scene?", "Adding photos of your characters keeps them recognizable. Our tutorial on consistent characters has more tips."],
      ["Which model is best for a story?", "HappyWan for long stories with your own cast, Hailuo H3 for cartoons, PixVerse V7 for anime."],
    ],
    films: ["Fantasy", "Drama", "Comedy"],
    related: ["/ai-movie-maker", "/photo-to-video", "/tutorials/consistent-characters"],
  },
  {
    path: "/photo-to-video",
    title: "Photo to Video AI: Make a Movie Starring Your Photos",
    description:
      "Upload family photos and 7Stories turns them into a cinematic movie with sound. Put your kids, partner, pets or products in a film with photo to video AI.",
    kicker: "Photo to video",
    h1: "Make a movie starring the people in your photos",
    lede:
      "Upload a few photos and 7Stories puts those people, pets, places or products into a real movie with sound. It is the easiest way to make a gift that feels personal.",
    sections: [
      {
        h2: "Your photos become the cast",
        body: [
          "Pick clear photos where faces are easy to see. 7Stories uses them as the cast, so the people on screen look like the people you love.",
          "Then choose an idea: a family adventure, a birthday surprise, a superhero adventure or a wedding story.",
        ],
      },
      {
        h2: "Gifts, greetings and memories",
        body: [
          "Send it to family, post it, or play it on the TV at the party. You keep every movie you make and can download it in up to 1080p.",
          "Photo movies are made with HappyWan by Alibaba Cloud, the model on 7Stories that works with your own photos, voices and starting frames.",
        ],
      },
    ],
    steps: [
      ["Upload photos", "People, pets, places or products."],
      ["Pick an idea", "Or write your own in a few lines."],
      ["Watch and share", "Download the movie and send it anywhere."],
    ],
    faq: [
      ["How many photos do I need?", "One clear photo per person is enough to start; a few more from different angles help."],
      ["Are my photos private?", "Your uploads are used to make your movie. Our privacy policy explains how they are handled."],
      ["How much does it cost?", "Movies are priced by model, length and quality, and the studio shows the exact price before you make one."],
    ],
    films: ["Drama", "Comedy", "Ads"],
    related: ["/ai-movie-maker", "/story-to-video", "/tutorials/wedding-story"],
  },
];
export const useCaseByPath = Object.fromEntries(useCases.map((u) => [u.path, u]));

// Short names for links between landing pages.
export const linkNames: Record<string, string> = {
  "/ai-movie-maker": "AI movie maker",
  "/story-to-video": "Story to video",
  "/photo-to-video": "Photo to video",
  "/models": "All AI video models",
  "/tutorials/consistent-characters": "Consistent characters",
  "/tutorials/wedding-story": "Wedding story walkthrough",
};
