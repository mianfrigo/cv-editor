import { type CvDoc, type ProfileSetup, sampleDoc } from "@cv/schema";

/**
 * The page shown beside the setup steps: the person's own heading as a new CV would have it, over
 * sample content so the template can be seen.
 */
export function previewDoc(details: Partial<ProfileSetup>, email: string): CvDoc {
  const {
    firstName = "",
    lastName = "",
    headline = "",
    phone = "",
    country = "",
    state = "",
    city = "",
  } = details;
  const doc = sampleDoc();
  doc.template = "banner";
  doc.sections.profile = {
    type: "profile",
    fullName: `${firstName.trim()} ${lastName.trim()}`.trim() || "Your Name",
    headline: headline.trim() || "Your headline",
    email,
    phone: phone.trim(),
    location: [city.trim() || state.trim(), country].filter(Boolean).join(", "),
    links: [],
  };
  return doc;
}
