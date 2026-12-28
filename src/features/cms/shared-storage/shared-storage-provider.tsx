import type { ReactNode } from "react";

import { isDevelopmentAppEnv } from "@/payload/env";
import { SharedStorageConfirm } from "./shared-storage-confirm";

type SharedStorageProviderProps = { children?: ReactNode };

/**
 * `admin.components.providers`: reads `APP_ENV` on the server per request. Only `development` mounts the warning
 * dialog; anywhere else the admin is exactly Payload's (the guards see no provider and let every step through).
 */
export const SharedStorageProvider = ({ children }: SharedStorageProviderProps) =>
  isDevelopmentAppEnv() ? <SharedStorageConfirm>{children}</SharedStorageConfirm> : <>{children}</>;
