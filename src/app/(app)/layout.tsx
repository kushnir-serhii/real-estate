import { APP_METADATA, AppDocument } from "@/app/app-document";

export const metadata = APP_METADATA;

const AppRootLayout = ({ children }: { children: React.ReactNode }) => <AppDocument>{children}</AppDocument>;

export default AppRootLayout;
