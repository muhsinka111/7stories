import {
  splitTime,
  clips,
  fitBudget,
  quote,
  Selection,
  usd,
  cents,
  qualities,
  videoModels,
  withModel,
  money,
  balanceCents,
} from "@/lib/rates";
export default function Quote({
  settings,
  change,
  disabled,
  directOnly = false,
  previous = 0,
  balance,
  starter = false,
  astra,
  collapse = false,
  onAuto,
}: {
  // The model Astra recommends for this brief.
  astra?: string;
  // Fold the model list away behind the chosen model (the studio).
  collapse?: boolean;
  // Hand the choice back to Astra after the customer picked a model.
  onAuto?: () => void;
  directOnly?: boolean;
  previous?: number;
  balance?: number | null;
  starter?: boolean;
  settings: Selection;
  change: (s: Selection) => void;
  disabled: boolean;
}) {
  const price = quote(settings),
    engine = videoModels[settings.videoModel],
    max = Math.min(600 - previous, engine?.max ?? 600),
    min = engine?.min ?? 2;
  const delta = balance == null ? null : balanceCents(balance) - price.max;
  const fit =
    delta !== null && delta < 0 && !previous
      ? fitBudget(settings, balance!)
      : null;
  function duration(n: number) {
    change({
      ...settings,
      duration: Math.max(min, Math.min(max, Math.round(n))),
    });
  }
  return (
    <fieldset disabled={disabled} className="price7">
      <legend>Production settings</legend>
      {price.motion > 0 && (
        <>
          {collapse ? (
            <details className="choose21">
              <summary>
                <span>
                  <small>
                    {onAuto ? "Your choice" : "Astra chose"}
                  </small>
                  <b>{engine.label}</b>
                  <span>{engine.best}</span>
                </span>
                <i>Change</i>
              </summary>
              {onAuto && (
                <button type="button" className="auto21" onClick={onAuto}>
                  Let Astra choose
                </button>
              )}
          {[
            ["HappyWan · made for 7stories", (k: string) => !videoModels[k].fal],
            ["Specialist models", (k: string) => !!videoModels[k].fal],
          ].map(([title, group]) => {
            const keys = Object.keys(videoModels).filter(
              (k) =>
                (group as (k: string) => boolean)(k) &&
                (!previous || !videoModels[k].fal),
            );
            return (
              keys.length > 0 && (
                <div key={title as string} className="lineup21">
                  <span className="group21">{title as string}</span>
                  <div className="engines7 models7">
                    {keys.map((key) => {
                      const m = videoModels[key],
                        next = withModel(settings, key);
                      return (
                        <button
                          type="button"
                          key={key}
                          aria-pressed={key === settings.videoModel}
                          onClick={() => change(next)}
                        >
                          <span className="top21">
                            <b>{m.label}</b>
                            <strong>{usd(cents(quote(next).motion))}</strong>
                          </span>
                          {(m.maker || key === astra || key === "happywan") && (
                            <span className="tags21">
                              {m.maker && <em>{m.maker}</em>}
                              {key === "happywan" && <i>Default</i>}
                              {key === astra && <i>Astra&apos;s pick</i>}
                            </span>
                          )}
                          <span className="best21">{m.best}</span>
                          <span>
                            {m.note}
                            {next.resolution !== settings.resolution &&
                              " · " + next.resolution}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            );
          })}
            </details>
          ) : (
            <>
              <small>Choose model</small>
          {[
            ["HappyWan · made for 7stories", (k: string) => !videoModels[k].fal],
            ["Specialist models", (k: string) => !!videoModels[k].fal],
          ].map(([title, group]) => {
            const keys = Object.keys(videoModels).filter(
              (k) =>
                (group as (k: string) => boolean)(k) &&
                (!previous || !videoModels[k].fal),
            );
            return (
              keys.length > 0 && (
                <div key={title as string} className="lineup21">
                  <span className="group21">{title as string}</span>
                  <div className="engines7 models7">
                    {keys.map((key) => {
                      const m = videoModels[key],
                        next = withModel(settings, key);
                      return (
                        <button
                          type="button"
                          key={key}
                          aria-pressed={key === settings.videoModel}
                          onClick={() => change(next)}
                        >
                          <span className="top21">
                            <b>{m.label}</b>
                            <strong>{usd(cents(quote(next).motion))}</strong>
                          </span>
                          {(m.maker || key === astra || key === "happywan") && (
                            <span className="tags21">
                              {m.maker && <em>{m.maker}</em>}
                              {key === "happywan" && <i>Default</i>}
                              {key === astra && <i>Astra&apos;s pick</i>}
                            </span>
                          )}
                          <span className="best21">{m.best}</span>
                          <span>
                            {m.note}
                            {next.resolution !== settings.resolution &&
                              " · " + next.resolution}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            );
          })}
            </>
          )}
          {engine?.fal && (
            <small>
              Makes your movie from your words in shots of up to {engine.clip}s
              each. Photos, audio, starting frames and continuing a movie use
              Movie or Pro.
            </small>
          )}
          <small>
            {previous ? "Quality matches the original" : "Choose video quality"}
          </small>
          <div className="engines7 quality21">
            {qualities.map((q, i) => (
              <button
                key={q}
                disabled={previous > 0 || engine?.rates[i] == null}
                aria-pressed={settings.resolution === q}
                type="button"
                onClick={() => change({ ...settings, resolution: q })}
              >
                <strong>{["Preview", "HD", "Full HD"][i]}</strong>
                <span>{q}</span>
                <b>
                  {engine?.rates[i] == null
                    ? "Not offered"
                    : usd(quote({ ...settings, resolution: q }).max)}
                </b>
              </button>
            ))}
          </div>
          <div className="settings7">
            <label>
              {previous ? "Add minutes" : "Minutes"}
              <select
                value={Math.floor(settings.duration / 60)}
                onChange={(e) =>
                  duration(+e.target.value * 60 + (settings.duration % 60))
                }
              >
                {Array.from({ length: Math.floor(max / 60) + 1 }, (_, i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
            </label>
            <label>
              Seconds
              <select
                value={settings.duration % 60}
                onChange={(e) =>
                  duration(
                    Math.floor(settings.duration / 60) * 60 +
                      Number(e.target.value),
                  )
                }
              >
                {Array.from({ length: 60 }, (_, i) => i)
                  .filter(
                    (i) =>
                      i + 60 * Math.floor(settings.duration / 60) >= min &&
                      i + 60 * Math.floor(settings.duration / 60) <= max,
                  )
                  .map((n) => (
                    <option key={n}>{n}</option>
                  ))}
              </select>
            </label>
          </div>
          <div className="preset7">
            {[5, 10, 15, 45, 60, 180, 600]
              .filter((t) => t <= max && t >= min)
              .map((n) => (
                <button type="button" key={n} aria-pressed={settings.duration===n} onClick={() => duration(n)}>
                  {n < 60 ? n + "s" : n / 60 + "m"}
                </button>
              ))}
          </div>
          <small>
            {previous > 0 ? "Existing film " + previous + "s + " : ""}
            {settings.duration}s ·{" "}
            {engine?.fal
              ? clips(settings.duration, settings.videoModel).length + " shot(s)."
              : splitTime(settings.duration).length + " scene(s). "}
            {!engine?.fal && settings.duration > 45
              ? "A script links clips up to 45s each using their last frames. Rendering continues in My studio."
              : ""}
          </small>
        </>
      )}
      {!directOnly && (
        <label>
          Script model
          <select
            value={settings.model}
            onChange={(e) => change({ ...settings, model: e.target.value })}
          >
            {price.motion > 0 && <option value="direct">Astra · Direct</option>}
            <option value="gpt-4o-mini">GPT-4o mini · Everyday</option>
            <option value="gpt-4.1">GPT-4.1 · Detailed</option>
          </select>
        </label>
      )}
      {price.motion > 0 && (
        <div>
          Movie with sound{" "}
          <span>
            {usd(cents(price.motion))} ·{" "}
            {usd(cents((price.motion / settings.duration) * 60))} per minute
          </span>
        </div>
      )}
      {price.cover > 0 && (
        <div>
          GPT Image 1 · Medium <span>up to $0.72</span>
        </div>
      )}
      <div>
        Writing{" "}
        <span>
          {price.script
            ? "up to " + usd(Math.ceil(price.script * 800))
            : "Included"}
        </span>
      </div>
      <div className="total7">
        {price.script || price.cover ? "Maximum total" : "Movie total"}{" "}
        <b>
          {usd(price.max)}
        </b>
      </div>
      {delta !== null && (
        <section className="budget22">
          <p>
            {starter ? "Starter allowance" : "Your balance"} · {money(balance!)}
          </p>
          {delta >= 0 ? (
            <b>{usd(delta)} left after this video</b>
          ) : (
            <>
              <p>
                Short by {usd(-delta)}.{" "}
                <a href="/credits" target="_blank" rel="noopener">
                  Add funds ↗
                </a>
              </p>
              {fit && (
                <button type="button" onClick={() => change(fit)}>
                  Fit {starter ? "my starter allowance" : "my balance"} ·{" "}
                  {fit.duration}s {fit.resolution}{" "}
                  {videoModels[fit.videoModel].label} ·{" "}
                  {usd(quote(fit).max)}
                </button>
              )}
            </>
          )}
        </section>
      )}
      <small>
        We hold the maximum price and return anything unused after
        generation.{" "}
        {!!(price.script || price.cover) &&
          "Final cost depends on OpenAI token use."}
      </small>
    </fieldset>
  );
}
