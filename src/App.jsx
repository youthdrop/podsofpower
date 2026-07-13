
import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, GeoJSON, useMap } from "react-leaflet";
import L from "leaflet";


const WINNER_COLORS = {
  "Henry Foster III": "#16a34a",
  "Johnny Lee Dang": "#2563eb",
  "Martha Abraham": "#f97316",
  Tie: "#a855f7",
  Suppressed: "#64748b",
  "No result": "#d1d5db",
};

function turnoutColor(value) {
  if (value == null) return "#d1d5db";
  if (value >= 40) return "#14532d";
  if (value >= 35) return "#166534";
  if (value >= 30) return "#15803d";
  if (value >= 25) return "#22c55e";
  if (value >= 20) return "#86efac";
  return "#dcfce7";
}

function marginColor(value) {
  if (value == null) return "#d1d5db";
  if (value >= 100) return "#7f1d1d";
  if (value >= 60) return "#b91c1c";
  if (value >= 30) return "#ef4444";
  if (value >= 15) return "#fca5a5";
  return "#fee2e2";
}

function percent(value, total) {
  if (value == null || !total) return "n/a";
  return `${((value / total) * 100).toFixed(1)}%`;
}

function FitBounds({ data }) {
  const map = useMap();

  useEffect(() => {
    if (!data?.features?.length) return;
    const layer = L.geoJSON(data);
    map.fitBounds(layer.getBounds(), { padding: [20, 20] });
  }, [data, map]);

  return null;
}


function popupHtml(precinct, result) {
  if (!result || result.candidate_votes == null) {
    return `
      <div class="map-popup">
        <h3>Precinct ${precinct}</h3>
        <p>No published candidate totals are attached to this precinct.</p>
      </div>
    `;
  }

  return `
    <div class="map-popup">
      <h3>Precinct ${precinct}</h3>
      <p class="popup-winner"><strong>Winner:</strong> ${result.winner}</p>
      <table>
        <tbody>
          <tr>
            <td>Henry Foster III</td>
            <td><strong>${result.henry_foster_iii}</strong> (${percent(
              result.henry_foster_iii,
              result.candidate_votes
            )})</td>
          </tr>
          <tr>
            <td>Martha Abraham</td>
            <td><strong>${result.martha_abraham}</strong> (${percent(
              result.martha_abraham,
              result.candidate_votes
            )})</td>
          </tr>
          <tr>
            <td>Johnny Lee Dang</td>
            <td><strong>${result.johnny_lee_dang}</strong> (${percent(
              result.johnny_lee_dang,
              result.candidate_votes
            )})</td>
          </tr>
          <tr>
            <td>Margin</td>
            <td><strong>${result.margin_votes} votes</strong></td>
          </tr>
          <tr>
            <td>Turnout</td>
            <td><strong>${result.turnout_pct.toFixed(2)}%</strong></td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function App() {
  const [results, setResults] = useState({});
  const [geoData, setGeoData] = useState(null);
  const [mode, setMode] = useState("winner");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState("Loading election map…");
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const geoResponse = await fetch("/district4.geojson");
        if (!geoResponse.ok) {
          throw new Error(
            "Map data is missing. Run npm run prepare-map once, then restart the site."
          );
        }

        const geo = await geoResponse.json();

        const resultData = {};
        geo.features = geo.features.map((feature) => {
          const result =
            feature.properties.candidate_votes == null
              ? null
              : {
                  precinct: feature.properties.precinct,
                  neighborhood: feature.properties.neighborhood,
                  registered_voters: feature.properties.registered_voters,
                  ballots_cast: feature.properties.ballots_cast,
                  turnout_pct: feature.properties.turnout_pct,
                  johnny_lee_dang: feature.properties.johnny_lee_dang,
                  henry_foster_iii: feature.properties.henry_foster_iii,
                  martha_abraham: feature.properties.martha_abraham,
                  candidate_votes: feature.properties.candidate_votes,
                  winner: feature.properties.winner,
                  margin_votes: feature.properties.margin_votes,
                };

          if (result) resultData[result.precinct] = result;

          return {
            ...feature,
            properties: {
              ...feature.properties,
              result,
            },
          };
        });

        setResults(resultData);

        setGeoData(geo);
        const matched = geo.features.filter((f) => f.properties.result).length;
        setStatus(`${matched} official election precincts matched.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load map.");
        setStatus("");
      }
    }

    load();
  }, []);

  const totals = useMemo(() => {
    const values = Object.values(results).filter((r) => r.candidate_votes != null);
    return {
      foster: values.reduce((sum, r) => sum + r.henry_foster_iii, 0),
      abraham: values.reduce((sum, r) => sum + r.martha_abraham, 0),
      dang: values.reduce((sum, r) => sum + r.johnny_lee_dang, 0),
    };
  }, [results]);

  const legend = useMemo(() => {
    if (mode === "winner") {
      return [
        ["Henry Foster III", "#16a34a"],
        ["Johnny Lee Dang", "#2563eb"],
        ["Martha Abraham", "#f97316"],
        ["Tie", "#a855f7"],
      ];
    }
    if (mode === "turnout") {
      return [
        ["40%+", "#14532d"],
        ["35–39.99%", "#166534"],
        ["30–34.99%", "#15803d"],
        ["25–29.99%", "#22c55e"],
        ["20–24.99%", "#86efac"],
        ["Below 20%", "#dcfce7"],
      ];
    }
    return [
      ["100+ votes", "#7f1d1d"],
      ["60–99", "#b91c1c"],
      ["30–59", "#ef4444"],
      ["15–29", "#fca5a5"],
      ["0–14", "#fee2e2"],
    ];
  }, [mode]);

  function fillColor(feature) {
    const result = feature.properties.result;
    if (!result) return WINNER_COLORS["No result"];
    if (mode === "turnout") return turnoutColor(result.turnout_pct);
    if (mode === "margin") return marginColor(result.margin_votes);
    return WINNER_COLORS[result.winner] || "#64748b";
  }

  function style(feature) {
    return {
      color: "#374151",
      weight: 1,
      fillColor: fillColor(feature),
      fillOpacity: 0.82,
    };
  }

  function onEachFeature(feature, layer) {
    const precinct = feature.properties.precinct;
    const result = feature.properties.result;
    layer.bindTooltip(
      result ? `Precinct ${precinct} — ${result.winner}` : `Precinct ${precinct}`,
      { sticky: true }
    );

    layer.bindPopup(popupHtml(precinct, result), {
      maxWidth: 360,
      className: "district-popup",
    });

    layer.on({
      click: () => setSelected(result ? { ...result, precinct } : { precinct }),
      mouseover: (event) => {
        event.target.setStyle({ weight: 3, color: "#111827" });
      },
      mouseout: (event) => {
        event.target.setStyle(style(feature));
      },
    });
  }

  const searchedResult =
    search.trim().length >= 4 ? results[String(Number(search.trim()))] : null;

  useEffect(() => {
    if (searchedResult) setSelected(searchedResult);
  }, [searchedResult]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="eyebrow">Pillars of the Community</div>
        <h1>District 4 Election Explorer</h1>
        <p className="subtitle">San Diego City Council Primary · June 2, 2026</p>

        <div className={`status ${error ? "status-error" : ""}`}>
          {error || status}
        </div>

        <section className="panel">
          <label htmlFor="mode">Color map by</label>
          <select id="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="winner">Precinct winner</option>
            <option value="turnout">Turnout</option>
            <option value="margin">Margin of victory</option>
          </select>

          <label htmlFor="search">Find election precinct</label>
          <input
            id="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Example: 291400"
          />
        </section>

        <section className="panel">
          <h2>Legend</h2>
          {legend.map(([label, color]) => (
            <div className="legend-row" key={label}>
              <span className="swatch" style={{ background: color }} />
              <span>{label}</span>
            </div>
          ))}
        </section>

        <section className="panel totals">
          <h2>District totals</h2>
          <div><span>Henry Foster III</span><strong>{totals.foster.toLocaleString()}</strong></div>
          <div><span>Martha Abraham</span><strong>{totals.abraham.toLocaleString()}</strong></div>
          <div><span>Johnny Lee Dang</span><strong>{totals.dang.toLocaleString()}</strong></div>
        </section>

        {selected && (
          <section className="panel selected">
            <h2>Precinct {selected.precinct}</h2>
            {selected.candidate_votes == null ? (
              <p>No published candidate totals are attached to this precinct.</p>
            ) : (
              <>
                <p className="winner">{selected.winner}</p>
                <div className="candidate-line">
                  <span>Henry Foster III</span>
                  <strong>
                    {selected.henry_foster_iii} ·{" "}
                    {percent(selected.henry_foster_iii, selected.candidate_votes)}
                  </strong>
                </div>
                <div className="candidate-line">
                  <span>Martha Abraham</span>
                  <strong>
                    {selected.martha_abraham} ·{" "}
                    {percent(selected.martha_abraham, selected.candidate_votes)}
                  </strong>
                </div>
                <div className="candidate-line">
                  <span>Johnny Lee Dang</span>
                  <strong>
                    {selected.johnny_lee_dang} ·{" "}
                    {percent(selected.johnny_lee_dang, selected.candidate_votes)}
                  </strong>
                </div>
                <div className="detail-grid">
                  <span>Margin</span><strong>{selected.margin_votes} votes</strong>
                  <span>Registered</span><strong>{selected.registered_voters.toLocaleString()}</strong>
                  <span>Ballots cast</span><strong>{selected.ballots_cast.toLocaleString()}</strong>
                  <span>Turnout</span><strong>{selected.turnout_pct.toFixed(2)}%</strong>
                </div>
              </>
            )}
          </section>
        )}
      </aside>

      <main className="map-wrap">
        <MapContainer center={[32.71, -117.05]} zoom={11} className="map">
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {geoData && (
            <>
              <GeoJSON
                key={mode}
                data={geoData}
                style={style}
                onEachFeature={onEachFeature}
              />
              <FitBounds data={geoData} />
            </>
          )}
        </MapContainer>
      </main>
    </div>
  );
}

export default App;
