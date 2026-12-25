import { createCaseStudyRoute } from "@/components/projects/case-study-route";

const route = createCaseStudyRoute("3d-online-shop");

export const generateMetadata = route.generateMetadata;
export default route.CaseStudyPage;
