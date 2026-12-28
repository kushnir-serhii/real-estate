import { ShieldMark } from "@/components/layout/shield-mark";
import { BRAND } from "@/constants/brand";

/** `admin.components.graphics.Logo`: the shield lockup above the sign-in form, with the word «Адмінка». */
export const AdminLogo = () => (
  <span className="dh-logo" role="img" aria-label={`${BRAND.name}: адмінка`}>
    <ShieldMark className="dh-logo__shield" />
    <span className="dh-logo__rule" aria-hidden="true" />
    <span className="dh-logo__wordmark" aria-hidden="true">
      <span>DIPLOMAT</span>
      <span>HALL</span>
    </span>
    <span className="dh-logo__caption" aria-hidden="true">
      Адмінка
    </span>
  </span>
);
