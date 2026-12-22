import { getTemplate, renderCv, templates } from "@cv/render";
import { type CvDoc, type DatedItem, diffPatch, type Section } from "@cv/schema";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { api, type Cv } from "../api.ts";
import { AiButton } from "./AiButton.tsx";
import { RichText } from "./RichText.tsx";
import { cvToText, htmlToText, textToHtml } from "./text.ts";

export function Editor() {
  const { id = "" } = useParams();
  const cv = useQuery({
    queryKey: ["cv", id],
    queryFn: () => api.get(id),
    staleTime: Number.POSITIVE_INFINITY,
  });
  if (cv.isPending) return <p className="center">Loading…</p>;
  if (cv.error) return <p className="center error">{cv.error.message}</p>;
  return <LoadedEditor key={id} cv={cv.data} />;
}

type State = { title: string; doc: CvDoc };
type Of<T extends Section["type"]> = Extract<Section, { type: T }>;
const newId = () => crypto.randomUUID().slice(0, 8);

function LoadedEditor({ cv }: { cv: Cv }) {
  const [state, setState] = useState<State>({ title: cv.title, doc: cv.doc });
  const saved = useRef(state);
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const [showVersions, setShowVersions] = useState(false);

  // Autosave: one second after the last change, send only what changed.
  useEffect(() => {
    const patch = diffPatch(saved.current, state) as object;
    if (Object.keys(patch).length === 0) return;
    const timer = setTimeout(async () => {
      setStatus("saving");
      try {
        await api.patch(cv.id, patch);
        saved.current = state;
        setStatus("saved");
      } catch {
        setStatus("error");
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [state, cv.id]);

  const preview = useMemo(() => renderCv(state.doc, state.title), [state]);
  const edit = (fn: (d: CvDoc) => void) =>
    setState((s) => {
      const doc = structuredClone(s.doc);
      fn(doc);
      return { ...s, doc };
    });
  const editSection = <T extends Section["type"]>(key: string, type: T, fn: (s: Of<T>) => void) =>
    edit((d) => {
      const s = d.sections[key];
      if (s?.type === type) fn(s as Of<T>);
    });
  const context = () => cvToText(state.doc);
  const keys = [...new Set([...state.doc.layout.side, ...state.doc.layout.main])];
  const template = getTemplate(state.doc.template);

  return (
    <div className="editor">
      <aside className="form">
        <header className="row">
          <Link to="/">← CVs</Link>
          <input
            className="title"
            value={state.title}
            onChange={(e) => setState((s) => ({ ...s, title: e.target.value }))}
            aria-label="CV title"
          />
          <span className={`status ${status}`}>
            {status === "error" ? "Not saved" : status === "saving" ? "Saving…" : "Saved"}
          </span>
        </header>

        <fieldset className="row">
          <label>
            Template{" "}
            <select
              value={state.doc.template}
              onChange={(e) =>
                edit((d) => {
                  d.template = e.target.value;
                })
              }
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Accent{" "}
            <input
              type="color"
              value={state.doc.style.accent ?? template.defaults.accent}
              onChange={(e) =>
                edit((d) => {
                  d.style.accent = e.target.value;
                })
              }
            />
          </label>
          <a href={api.pdfUrl(cv.id)}>Download PDF</a>
          <button type="button" className="link" onClick={() => setShowVersions(!showVersions)}>
            History
          </button>
        </fieldset>

        {showVersions && (
          <Versions
            cvId={cv.id}
            onRestored={(r) => {
              saved.current = { title: r.title, doc: r.doc };
              setState(saved.current);
            }}
          />
        )}

        {keys.map((key) => {
          const s = state.doc.sections[key];
          if (!s) return null;
          switch (s.type) {
            case "profile":
              return (
                <fieldset key={key}>
                  <legend>Profile</legend>
                  {(["fullName", "headline", "email", "phone", "location"] as const).map((f) => (
                    <label key={f}>
                      {f}
                      <input
                        value={s[f]}
                        onChange={(e) =>
                          editSection(key, "profile", (p) => {
                            p[f] = e.target.value;
                          })
                        }
                      />
                    </label>
                  ))}
                  <label>
                    links (one per line)
                    <textarea
                      value={s.links.join("\n")}
                      onChange={(e) =>
                        editSection(key, "profile", (p) => {
                          p.links = e.target.value.split("\n");
                        })
                      }
                    />
                  </label>
                </fieldset>
              );
            case "text":
              return (
                <fieldset key={key}>
                  <legend>{s.label}</legend>
                  <RichText
                    value={s.html}
                    onChange={(html) =>
                      editSection(key, "text", (t) => {
                        t.html = html;
                      })
                    }
                  />
                  <AiButton
                    task="summary"
                    input={() => ({ text: htmlToText(s.html) || "(empty)", context: context() })}
                    onInsert={(text) =>
                      editSection(key, "text", (t) => {
                        t.html = textToHtml(text);
                      })
                    }
                  />
                  <AiButton
                    task="proofread"
                    input={() => ({ text: htmlToText(s.html) })}
                    onInsert={(text) =>
                      editSection(key, "text", (t) => {
                        t.html = textToHtml(text);
                      })
                    }
                  />
                </fieldset>
              );
            case "dated":
              return (
                <fieldset key={key}>
                  <legend>{s.label}</legend>
                  {s.items.map((item, i) => {
                    const set = (fn: (it: DatedItem) => void) =>
                      editSection(key, "dated", (d) => {
                        const it = d.items[i];
                        if (it) fn(it);
                      });
                    return (
                      <div key={item.id} className="item-form">
                        <div className="grid2">
                          {(["title", "org", "start", "end"] as const).map((f) => (
                            <label key={f}>
                              {f}
                              <input
                                value={item[f]}
                                onChange={(e) =>
                                  set((it) => {
                                    it[f] = e.target.value;
                                  })
                                }
                              />
                            </label>
                          ))}
                        </div>
                        <RichText
                          value={item.html}
                          onChange={(html) =>
                            set((it) => {
                              it.html = html;
                            })
                          }
                        />
                        <AiButton
                          task="improve"
                          input={() => ({
                            text: htmlToText(item.html) || item.title,
                            context: context(),
                          })}
                          onInsert={(text) =>
                            set((it) => {
                              it.html = textToHtml(text);
                            })
                          }
                        />
                        <button
                          type="button"
                          className="link"
                          onClick={() =>
                            editSection(key, "dated", (d) => {
                              d.items.splice(i, 1);
                            })
                          }
                        >
                          Remove
                        </button>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      editSection(key, "dated", (d) =>
                        d.items.push({
                          id: newId(),
                          title: "",
                          org: "",
                          start: "",
                          end: "",
                          html: "",
                        }),
                      )
                    }
                  >
                    Add entry
                  </button>
                </fieldset>
              );
            case "skills":
              return (
                <fieldset key={key}>
                  <legend>{s.label}</legend>
                  {s.items.map((item, i) => (
                    <div key={item.id} className="row">
                      <input
                        value={item.name}
                        aria-label="Skill"
                        onChange={(e) =>
                          editSection(key, "skills", (d) => {
                            const it = d.items[i];
                            if (it) it.name = e.target.value;
                          })
                        }
                      />
                      <input
                        type="range"
                        min={0}
                        max={5}
                        value={item.level}
                        aria-label="Level"
                        onChange={(e) =>
                          editSection(key, "skills", (d) => {
                            const it = d.items[i];
                            if (it) it.level = Number(e.target.value);
                          })
                        }
                      />
                      <button
                        type="button"
                        className="link"
                        onClick={() =>
                          editSection(key, "skills", (d) => {
                            d.items.splice(i, 1);
                          })
                        }
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      editSection(key, "skills", (d) =>
                        d.items.push({ id: newId(), name: "", level: 3 }),
                      )
                    }
                  >
                    Add skill
                  </button>
                  <AiButton
                    task="skills"
                    input={() => ({
                      text: s.items.map((i) => i.name).join(", ") || "(none yet)",
                      context: context(),
                    })}
                    onInsert={(text) =>
                      editSection(key, "skills", (d) => {
                        for (const name of text
                          .split(",")
                          .map((n) => n.trim())
                          .filter(Boolean)) {
                          if (!d.items.some((i) => i.name.toLowerCase() === name.toLowerCase())) {
                            d.items.push({ id: newId(), name: name.slice(0, 200), level: 3 });
                          }
                        }
                      })
                    }
                  />
                </fieldset>
              );
          }
          return null;
        })}
      </aside>

      <section className="preview">
        <iframe title="CV preview" sandbox="" srcDoc={preview} />
      </section>
    </div>
  );
}

function Versions({ cvId, onRestored }: { cvId: string; onRestored: (cv: Cv) => void }) {
  const versions = useQuery({ queryKey: ["versions", cvId], queryFn: () => api.versions(cvId) });
  return (
    <fieldset>
      <legend>History</legend>
      {versions.data?.length === 0 && <p>No earlier versions yet.</p>}
      <ul className="versions">
        {versions.data?.map((v) => (
          <li key={v.id} className="row">
            {new Date(v.createdAt).toLocaleString()} <small>{v.reason}</small>
            <button
              type="button"
              className="link"
              onClick={async () => {
                onRestored(await api.restore(cvId, v.id));
                versions.refetch();
              }}
            >
              Restore
            </button>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
