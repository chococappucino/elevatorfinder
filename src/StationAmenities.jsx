import { useLanguage } from "./i18n/LanguageProvider.jsx";

function AmenityList({ title, entries, status }) {
  const { t } = useLanguage();
  return (
    <section className="station-amenity-group">
      <h4>{title}</h4>
      {status !== "fulfilled" ? (
        <p>{t(status === "not_configured" ? "amenities.notConfigured" : "amenities.unavailable")}</p>
      ) : entries.length ? (
        <ul>
          {entries.map((entry, index) => (
            <li key={`${entry.line}-${entry.name}-${index}`}>
              <strong>{entry.name || title}</strong>
              <span>{[entry.line, entry.floor, entry.gateSide, entry.exit && t("amenities.exit", { exit: entry.exit }), entry.location].filter(Boolean).join(" · ")}</span>
              {entry.hours && <small>{t("amenities.hours", { hours: entry.hours })}</small>}
            </li>
          ))}
        </ul>
      ) : <p>{t("amenities.none")}</p>}
    </section>
  );
}

export default function StationAmenities({ result }) {
  const { t } = useLanguage();
  if (!result) return null;
  return (
    <section className="station-amenities" aria-label={t("amenities.title")}>
      <h3>{t("amenities.title")}</h3>
      <div className="station-amenity-grid">
        <AmenityList title={t("amenities.nursing")} entries={result.nursing || []} status={result.sources?.nursing} />
        <AmenityList title={t("amenities.restroom")} entries={result.restrooms || []} status={result.sources?.restrooms} />
      </div>
      <p className="station-source">{t("amenities.source")}</p>
    </section>
  );
}
