import { createCaseStudyRoute } from "@/components/projects/case-study-route";

const route = createCaseStudyRoute("zino");

export const generateMetadata = route.generateMetadata;
export default route.CaseStudyPage;
