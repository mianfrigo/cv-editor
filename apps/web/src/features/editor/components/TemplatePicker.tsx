import { renderCv, templates } from "@cv/render";
import { type CvDoc, sampleDoc } from "@cv/schema";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import {
  Box,
  ButtonBase,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
} from "@mui/material";
import { useMemo } from "react";
import samplePhoto from "../../../assets/images/sample-photo.jpg?inline";
import { PageFrame } from "../../../components/common/PageFrame/PageFrame.tsx";
import { tokens } from "../../../styles/theme.ts";
import { pagePx } from "../../../utils/pagePx.ts";

/**
 * Every template drawn with a sample CV, so a new, empty CV still gets a meaningful preview.
 * The user's colours, font, size and language carry over to the previews.
 */
const a4 = pagePx();

export function TemplatePicker(props: {
  open: boolean;
  doc: CvDoc;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const { doc } = props;
  // Cheap to skip while closed: the dialog content is not mounted then.
  const pages = useMemo(() => {
    const sample = { ...sampleDoc(), style: doc.style, language: doc.language };
    if (sample.sections.profile?.type === "profile") sample.sections.profile.photo = samplePhoto;
    return templates.map((t) => ({
      t,
      html: renderCv({ ...sample, template: t.id }, "Sample CV"),
    }));
  }, [doc.style, doc.language]);

  return (
    <Dialog open={props.open} onClose={props.onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogTitle sx={{ display: "flex", alignItems: "center", pr: 1.5 }}>
        <Box sx={{ flex: 1 }}>Choose a template</Box>
        <IconButton aria-label="Close" onClick={props.onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ bgcolor: tokens.soft }}>
        <Box
          role="radiogroup"
          aria-label="Template"
          sx={{
            display: "grid",
            gap: 2.5,
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 150px), 1fr))",
            py: 1,
          }}
        >
          {pages.map(({ t, html }) => {
            const on = t.id === doc.template;
            return (
              <ButtonBase
                key={t.id}
                role="radio"
                aria-checked={on}
                autoFocus={on}
                onClick={() => props.onPick(t.id)}
                sx={{ display: "block", alignSelf: "start", textAlign: "left", borderRadius: 3 }}
              >
                <Box
                  sx={{
                    position: "relative",
                    overflow: "hidden",
                    bgcolor: "#fff",
                    borderRadius: 3,
                    border: "2px solid",
                    borderColor: on ? "primary.main" : "divider",
                    boxShadow: on
                      ? `0 0 0 3px ${tokens.tint}`
                      : "0 8px 20px -16px rgba(20,40,90,.4)",
                    aspectRatio: `${a4.w} / ${a4.h}`,
                    transition: "box-shadow .15s, border-color .15s",
                    ".MuiButtonBase-root:hover > &": { borderColor: "primary.main" },
                  }}
                >
                  <PageFrame html={html} title={`${t.name} template preview`} />
                  {on && (
                    <Box
                      sx={{
                        position: "absolute",
                        top: 8,
                        right: 8,
                        width: 24,
                        height: 24,
                        display: "grid",
                        placeItems: "center",
                        borderRadius: "50%",
                        bgcolor: "primary.main",
                        color: "#fff",
                      }}
                    >
                      <CheckIcon sx={{ fontSize: 16 }} />
                    </Box>
                  )}
                </Box>
                <Typography sx={{ mt: 1, fontWeight: 800 }}>{t.name}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                  {t.description}
                </Typography>
                {t.screening && (
                  <Chip
                    label="Best for screening systems"
                    size="small"
                    color="success"
                    variant="outlined"
                    sx={{
                      mt: 0.75,
                      maxWidth: "100%",
                      height: "auto",
                      "& .MuiChip-label": { whiteSpace: "normal", py: 0.25 },
                    }}
                  />
                )}
              </ButtonBase>
            );
          })}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
