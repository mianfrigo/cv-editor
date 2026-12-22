import type { Section } from "@cv/schema";
import { Box } from "@mui/material";
import { Panel } from "./Panel.tsx";
import { SectionForm } from "./SectionForm.tsx";
import { sectionLabel } from "./SectionRail.tsx";
import type { EditSection } from "./types.ts";

export function Inspector(props: {
  selectedKey: string;
  section: Section | undefined;
  editSection: EditSection;
  context: () => string;
  language: string;
  onClose: () => void;
}) {
  const { section } = props;
  return (
    <Panel
      label="Inspector"
      title={
        <>
          Edit:{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            {section ? sectionLabel(section) : ""}
          </Box>
        </>
      }
      onClose={props.onClose}
    >
      {section && (
        <SectionForm
          id={props.selectedKey}
          section={section}
          editSection={props.editSection}
          context={props.context}
          language={props.language}
        />
      )}
    </Panel>
  );
}
