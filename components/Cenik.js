import { useState, useEffect, useCallback } from "react";

export default function Cenik({ admin = false, onUnauthorized, refreshTrigger = 0 }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const loadCenik = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/cenik");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ceník se nepodařilo načíst.");
      setText(typeof data.text === "string" ? data.text : "");
    } catch (error) {
      setError(error.message || "Ceník se nepodařilo načíst.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCenik();
  }, [loadCenik, refreshTrigger]);

  const saveCenik = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/cenik", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ text })
      });
      const data = await res.json();
      if (res.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Ceník se nepodařilo uložit.");
      setSaved(true);
    } catch (error) {
      setError(error.message || "Ceník se nepodařilo uložit.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Načítám...</div>;

  return (
    <section style={{ background: "#fff", padding: 20, borderRadius: 8, boxShadow: "0 2px 4px rgba(0,0,0,0.1)" }}>
      <h2>Ceník</h2>
      {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
      {saved && <p role="status" style={{ color: "#067647" }}>Ceník byl uložen.</p>}
      {admin ? (
        <>
          <label htmlFor="cenik-text">Text ceníku</label>
          <textarea
            id="cenik-text"
            rows={8}
            style={{ width: "100%", boxSizing: "border-box", marginTop: 8 }}
            value={text}
            onChange={e => setText(e.target.value)}
          />
          <br />
          <button onClick={saveCenik} disabled={saving} style={{ marginTop: 10 }}>
            {saving ? "Ukládám..." : "Uložit ceník"}
          </button>
        </>
      ) : (
        <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
          {text || "Zatím není žádný obsah."}
        </div>
      )}
    </section>
  );
}
