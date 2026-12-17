import { useEffect, useState } from "react";
import {
  directionLabel,
  fetchCorridor,
  fetchPeaks,
  formatDuration,
  type Congestion,
  type CorridorResponse,
  type Peak,
} from "./api";
import { CorridorMap } from "./components/CorridorMap";
import { StatusBadge } from "./components/StatusBadge";

const HOUR_MS = 60 * 60 * 1000;

function worstLevel(data: CorridorResponse): Congestion {
  const levels = data.legs
    .map((l) => l.drive?.congestion)
    .filter(Boolean) as Congestion[];
  if (levels.includes("intenso")) return "intenso";
  if (levels.includes("moderado")) return "moderado";
  return "livre";
}

export default function App() {
  const [corridor, setCorridor] = useState<CorridorResponse | null>(null);
  const [peaks, setPeaks] = useState<Peak[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = async () => {
    setPending(true);
    try {
      const [c, p] = await Promise.all([fetchCorridor(), fetchPeaks(14)]);
      setCorridor(c);
      setPeaks(p.peaks);
      setError(null);
    } catch {
      setError("Não foi possível carregar os dados agora.");
    } finally {
      setPending(false);
    }
  };

  useEffect(() => {
    load();
    const id = window.setInterval(load, HOUR_MS);
    return () => window.clearInterval(id);
  }, []);

  const scrollLive = () => {
    document.getElementById("ao-vivo")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="page">
      <header className="hero">
        <div className="hero__backdrop" aria-hidden="true">
          <div className="hero__grid" />
        </div>
        <div className="hero__inner">
          <div className="hero__copy">
            <p className="eyebrow">Relatório vivo · Belo Horizonte</p>
            <h1 className="brand">Trânsito Pampulha</h1>
            <p className="headline">
              A fluidez do corredor Braúnas ↔ Praça Sete exige atenção agora.
            </p>
            <p className="lede">
              Tempos de carro e transporte público, congestionamento e picos
              diários para embasar a conversa com as autoridades.
            </p>
            <button type="button" className="cta" onClick={scrollLive}>
              Ver situação agora
            </button>
          </div>
          <p className="hero__caption">
            Otacílio Negrão de Lima × Av. Braúnas → Praça Sete
          </p>
        </div>
      </header>

      <main>
        <section id="ao-vivo" className="section">
          <div className="section__head">
            <h2>Situação ao vivo</h2>
            <p>
              Atualização a cada hora. A fonte aparece no painel (Google Routes
              ou mock de fallback).
            </p>
          </div>

          {error && <p className="error">{error}</p>}

          {corridor && (
            <>
              <div className="live-meta">
                <StatusBadge level={worstLevel(corridor)} />
                <time dateTime={corridor.updated_at} className="mono">
                  {new Date(corridor.updated_at).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </time>
                {corridor.stale && <span className="stale">dado atrasado</span>}
                <span className="source">fonte: {corridor.source}</span>
                <button
                  type="button"
                  className="linkish"
                  onClick={load}
                  disabled={pending}
                >
                  Atualizar
                </button>
              </div>

              <CorridorMap data={corridor} />

              <div className="legs">
                {corridor.legs.map((leg) => (
                  <article key={leg.direction} className="leg">
                    <h3>{directionLabel(leg.direction)}</h3>
                    <dl>
                      <div>
                        <dt>Carro</dt>
                        <dd className="tick">
                          {leg.drive
                            ? formatDuration(leg.drive.duration_sec)
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt>Transporte público</dt>
                        <dd className="tick">
                          {leg.transit
                            ? formatDuration(leg.transit.duration_sec)
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt>Congestionamento</dt>
                        <dd>
                          {leg.drive ? (
                            <StatusBadge level={leg.drive.congestion} />
                          ) : (
                            "—"
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>Atraso vs livre</dt>
                        <dd className="mono">
                          {leg.drive
                            ? `${Math.round((leg.drive.delay_ratio - 1) * 100)}%`
                            : "—"}
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="section section--peaks">
          <div className="section__head">
            <h2>Picos diários</h2>
            <p>
              Evidência do pior horário de cada dia no corredor — base para
              intervenção.
            </p>
          </div>
          <div className="peaks-scroll">
            <ul className="peaks">
              {peaks.length === 0 && (
                <li className="peaks__empty">Ainda sem histórico suficiente.</li>
              )}
              {peaks.map((p) => (
                <li
                  key={`${p.day}-${p.direction}`}
                  className={
                    p.congestion === "intenso" ? "peak peak--critical" : "peak"
                  }
                >
                  <span className="peak__day mono">{p.day}</span>
                  <span className="peak__dir">{directionLabel(p.direction)}</span>
                  <span className="peak__time mono">
                    {new Date(p.peak_at).toLocaleTimeString("pt-BR", {
                      timeZone: "America/Sao_Paulo",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="tick">{formatDuration(p.duration_sec)}</span>
                  <StatusBadge level={p.congestion} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="footer">
        <p>
          Dados estimados para discussão pública. Quando a fonte for Google
          Routes, não constituem dado oficial da PBH/SUMOB. Operação em free
          tier com mock por padrão para não gerar custo.
        </p>
      </footer>
    </div>
  );
}
