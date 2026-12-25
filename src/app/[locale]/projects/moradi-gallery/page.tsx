import { createCaseStudyRoute } from "@/components/projects/case-study-route";

const route = createCaseStudyRoute("moradi-gallery");

export const generateMetadata = route.generateMetadata;
export default route.CaseStudyPage;
