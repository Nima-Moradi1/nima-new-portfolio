import { createCaseStudyRoute } from "@/components/projects/case-study-route";

const route = createCaseStudyRoute("telsi-erp");

export const generateMetadata = route.generateMetadata;
export default route.CaseStudyPage;
