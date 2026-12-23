import { webHref } from "@cv/render";
import type { DatedItem, Section } from "@cv/schema";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutline from "@mui/icons-material/DeleteOutlineOutlined";
import {
  Alert,
  Avatar,
  Box,
  Button,
  IconButton,
  Paper,
  Slider,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { Group } from "../ui.tsx";
import { AiAssist } from "./AiAssist.tsx";
import { photoFromFile } from "./photo.ts";
import { SortableRow } from "./Reorder.tsx";
import { RichText } from "./RichText.tsx";
import { moveItem } from "./structure.ts";
import { htmlToText, textToHtml } from "./text.ts";
import type { EditSection } from "./types.ts";

const newId = () => crypto.randomUUID().slice(0, 8);

/** Picks, crops and removes the profile photo. The photo is optional and printed by some templates. */
function PhotoField(props: { photo?: string; onChange: (photo: string | undefined) => void }) {
  const [error, setError] = useState("");
  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
        <Avatar src={props.photo} alt="" sx={{ width: 56, height: 56, bgcolor: "action.hover" }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700 }}>Photo</Typography>
          <Typography variant="caption" color="text.secondary">
            Optional. JPEG, PNG or WebP.
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}>
            <Button component="label" size="small" variant="outlined">
              {props.photo ? "Replace" : "Upload"}
              <input
                hidden
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    setError("");
                    props.onChange(await photoFromFile(file));
                  } catch (err) {
                    setError((err as Error).message);
                  }
                }}
              />
            </Button>
            {props.photo && (
              <Button size="small" onClick={() => props.onChange(undefined)}>
                Remove
              </Button>
            )}
          </Stack>
        </Box>
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}
    </Box>
  );
}

/** Content fields (and the AI help that fits the section) for the selected section. */
export function SectionForm(props: {
  id: string;
  section: Section;
  editSection: EditSection;
  context: () => string;
  language: string;
}) {
  const { id, section: s, editSection, context, language } = props;
  const title = (type: "text" | "dated" | "skills", label: string) => (
    <TextField
      label="Section title"
      value={label}
      sx={{ mb: 1.75 }}
      onChange={(e) =>
        editSection(id, type, (d) => {
          d.label = e.target.value;
        })
      }
    />
  );

  switch (s.type) {
    case "profile":
      return (
        <Group title="Content">
          <Stack spacing={1.75}>
            <PhotoField
              photo={s.photo}
              onChange={(photo) =>
                editSection(id, "profile", (p) => {
                  if (photo) p.photo = photo;
                  else delete p.photo;
                })
              }
            />
            {(
              [
                ["fullName", "Full name"],
                ["headline", "Headline"],
                ["email", "Email"],
                ["phone", "Phone"],
                ["location", "Location"],
              ] as const
            ).map(([f, label]) => (
              <TextField
                key={f}
                label={label}
                value={s[f]}
                onChange={(e) =>
                  editSection(id, "profile", (p) => {
                    p[f] = e.target.value;
                  })
                }
              />
            ))}
            <TextField
              label="Links (one per line)"
              multiline
              minRows={2}
              value={s.links.join("\n")}
              onChange={(e) =>
                editSection(id, "profile", (p) => {
                  p.links = e.target.value.split("\n");
                })
              }
            />
          </Stack>
        </Group>
      );

    case "text":
      return (
        <>
          <Group title="Content">
            {title("text", s.label)}
            <RichText
              label={s.label}
              value={s.html}
              onChange={(html) =>
                editSection(id, "text", (t) => {
                  t.html = html;
                })
              }
            />
          </Group>
          <Group title="Write with AI" hint="You decide what stays">
            <AiAssist
              tasks={["summary", "improve", "proofread"]}
              language={language}
              input={(task) =>
                task === "summary"
                  ? { text: htmlToText(s.html) || "(empty)", context: context() }
                  : { text: htmlToText(s.html) || "(empty)" }
              }
              onInsert={(_, text) =>
                editSection(id, "text", (t) => {
                  t.html = textToHtml(text);
                })
              }
            />
          </Group>
        </>
      );

    case "dated":
      return (
        <Group
          title="Content"
          hint={`${s.items.length} ${s.items.length === 1 ? "entry" : "entries"}`}
        >
          {title("dated", s.label)}
          <Stack spacing={1.75}>
            {s.items.map((item, i) => {
              const move = (from: number, to: number) =>
                editSection(id, "dated", (d) => moveItem(d.items, from, to));
              const set = (fn: (it: DatedItem) => void) =>
                editSection(id, "dated", (d) => {
                  const it = d.items[i];
                  if (it) fn(it);
                });
              return (
                <SortableRow
                  key={item.id}
                  top
                  index={i}
                  count={s.items.length}
                  label={item.title || "entry"}
                  onMove={move}
                >
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
                    <Box
                      sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.25, mb: 1.25 }}
                    >
                      {(
                        [
                          ["title", "Role", true],
                          ["org", "Organisation", true],
                          ["orgUrl", "Organisation link", true],
                          ["start", "From", false],
                          ["end", "To", false],
                        ] as const
                      ).map(([f, label, wide]) => {
                        const badLink = f === "orgUrl" && !!item.orgUrl && !webHref(item.orgUrl);
                        return (
                          <TextField
                            key={f}
                            label={label}
                            placeholder={f === "orgUrl" ? "example.com (optional)" : undefined}
                            sx={wide ? { gridColumn: "1 / -1" } : undefined}
                            value={item[f] ?? ""}
                            error={badLink}
                            helperText={
                              badLink ? "Enter a web address, like example.com" : undefined
                            }
                            onChange={(e) =>
                              set((it) => {
                                it[f] = e.target.value;
                              })
                            }
                          />
                        );
                      })}
                    </Box>
                    <RichText
                      label={`${item.title || "Entry"} details`}
                      value={item.html}
                      onChange={(html) =>
                        set((it) => {
                          it.html = html;
                        })
                      }
                    />
                    <Stack
                      direction="row"
                      sx={{ alignItems: "flex-start", justifyContent: "space-between", mt: 1.25 }}
                    >
                      <AiAssist
                        tasks={["improve"]}
                        language={language}
                        input={() => ({
                          text: htmlToText(item.html) || item.title,
                          context: context(),
                        })}
                        onInsert={(_, text) =>
                          set((it) => {
                            it.html = textToHtml(text);
                          })
                        }
                      />
                      <Tooltip title="Remove entry">
                        <IconButton
                          aria-label="Remove entry"
                          onClick={() =>
                            editSection(id, "dated", (d) => {
                              d.items.splice(i, 1);
                            })
                          }
                        >
                          <DeleteOutline />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Paper>
                </SortableRow>
              );
            })}
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={() =>
                editSection(id, "dated", (d) =>
                  d.items.push({ id: newId(), title: "", org: "", start: "", end: "", html: "" }),
                )
              }
            >
              Add entry
            </Button>
          </Stack>
        </Group>
      );

    case "skills":
      return (
        <>
          <Group title="Content" hint={`${s.items.length} skills`}>
            {title("skills", s.label)}
            <Stack spacing={1.5}>
              {s.items.map((item, i) => (
                <SortableRow
                  key={item.id}
                  index={i}
                  count={s.items.length}
                  label={item.name || "skill"}
                  onMove={(from, to) =>
                    editSection(id, "skills", (d) => moveItem(d.items, from, to))
                  }
                >
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                    <TextField
                      value={item.name}
                      placeholder="Skill"
                      sx={{ flex: 1, minWidth: 0 }}
                      slotProps={{ htmlInput: { "aria-label": "Skill" } }}
                      onChange={(e) =>
                        editSection(id, "skills", (d) => {
                          const it = d.items[i];
                          if (it) it.name = e.target.value;
                        })
                      }
                    />
                    <Slider
                      size="small"
                      min={0}
                      max={5}
                      step={1}
                      marks
                      value={item.level}
                      aria-label={`${item.name || "Skill"} level`}
                      sx={{ width: 72, flex: "none", mx: 0.5 }}
                      onChange={(_, v) =>
                        editSection(id, "skills", (d) => {
                          const it = d.items[i];
                          if (it) it.level = v as number;
                        })
                      }
                    />
                    <IconButton
                      aria-label={`Remove ${item.name || "skill"}`}
                      onClick={() =>
                        editSection(id, "skills", (d) => {
                          d.items.splice(i, 1);
                        })
                      }
                    >
                      <DeleteOutline />
                    </IconButton>
                  </Stack>
                </SortableRow>
              ))}
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={() =>
                  editSection(id, "skills", (d) =>
                    d.items.push({ id: newId(), name: "", level: 3 }),
                  )
                }
              >
                Add skill
              </Button>
            </Stack>
          </Group>
          <Group title="Write with AI" hint="You decide what stays">
            <AiAssist
              tasks={["skills"]}
              language={language}
              input={() => ({
                text: s.items.map((i) => i.name).join(", ") || "(none yet)",
                context: context(),
              })}
              onInsert={(_, text) =>
                editSection(id, "skills", (d) => {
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
          </Group>
        </>
      );
  }
}
