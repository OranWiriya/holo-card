import { useEffect, useState } from "react";
import {
  disableAnalytics,
  enableAnalytics,
  getConsent,
} from "../lib/analytics";
import { translate, type Language, type MessageKey } from "../lib/i18n";

function currentLanguage(): Language {
  return document.documentElement.lang === "en" ? "en" : "th";
}

export default function ConsentBanner() {
  const [visible, setVisible] = useState(() => getConsent() === null);
  const [language, setLanguage] = useState<Language>(currentLanguage);

  useEffect(() => {
    const observer = new MutationObserver(() => setLanguage(currentLanguage()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    });
    return () => observer.disconnect();
  }, []);

  if (!visible) return null;

  const t = (key: MessageKey) => translate(language, key);
  const choose = (granted: boolean) => {
    if (granted) enableAnalytics();
    else disableAnalytics();
    setVisible(false);
  };

  return (
    <div
      className="consent-banner"
      role="region"
      aria-label={t("consentAriaLabel")}
    >
      <p>{t("consentText")}</p>
      <div className="consent-banner-actions">
        <button
          type="button"
          className="btn secondary"
          onClick={() => choose(false)}
        >
          {t("consentDeny")}
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={() => choose(true)}
        >
          {t("consentAccept")}
        </button>
      </div>
    </div>
  );
}
