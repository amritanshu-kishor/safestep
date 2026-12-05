import { useEffect, useState, type FormEvent } from "react";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { fetchUserSettings, updateUserSettings } from "@/services/api/modules";
import type { UserSettings } from "@/services/api/types";
import { useAuth } from "@/services/auth/AuthContext";

const DEFAULT_SETTINGS: UserSettings = {
  notifyCriticalAlerts: true,
  notifyIncidentUpdates: true,
  guardianAutoRelay: false,
  retainEvidenceMetadata: true,
  sessionTimeoutMinutes: 60,
};

export function SettingsPage() {
  const { session, logout } = useAuth();
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [endpointAvailable, setEndpointAvailable] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchUserSettings(controller.signal).then((res) => {
      setEndpointAvailable(res.endpointAvailable);
      setNotice(res.notice ?? null);
      if (res.data) setSettings(res.data);
    });
    return () => controller.abort();
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const updated = await updateUserSettings(settings);
      setSettings(updated);
      setSaveMessage("Preferences updated.");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <span className="eyebrow">Account & Privacy</span>
        <h1 style={{ margin: "0.25rem 0 0", fontSize: "1.5rem", fontWeight: 600 }}>Settings</h1>
      </div>

      {notice && <ServiceNotice tone="warning" title="Settings Persistence Status" detail={notice} />}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card padding="md">
          <h2 style={{ margin: "0 0 0.875rem", fontSize: "1rem", fontWeight: 600 }}>Account & Session</h2>
          <dl style={{ margin: 0, display: "grid", gap: "0.625rem", fontSize: "0.875rem" }}>
            <div>
              <dt style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>Signed-in email</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{session?.user.email ?? "Unknown"}</dd>
            </div>
            <div>
              <dt style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>Session mode</dt>
              <dd style={{ margin: 0 }}>
                {session?.isDevPreview ? "Development Preview Session (Dev-Only)" : "Authenticated Bearer Session"}
              </dd>
            </div>
          </dl>
          <div style={{ marginTop: "1rem" }}>
            <Button variant="secondary" size="sm" onClick={() => logout()}>
              End current session
            </Button>
          </div>
        </Card>

        <Card padding="md">
          <h2 style={{ margin: "0 0 0.875rem", fontSize: "1rem", fontWeight: 600 }}>
            Security, Privacy & Notification Controls
          </h2>
          <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem" }}>
              <input
                type="checkbox"
                checked={settings.notifyCriticalAlerts}
                onChange={(e) => setSettings({ ...settings, notifyCriticalAlerts: e.target.checked })}
              />
              <span>Notify immediately on critical threat findings</span>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem" }}>
              <input
                type="checkbox"
                checked={settings.notifyIncidentUpdates}
                onChange={(e) => setSettings({ ...settings, notifyIncidentUpdates: e.target.checked })}
              />
              <span>Notify on incident status or verification updates</span>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem" }}>
              <input
                type="checkbox"
                checked={settings.guardianAutoRelay}
                onChange={(e) => setSettings({ ...settings, guardianAutoRelay: e.target.checked })}
              />
              <span>Allow authorized Family Guardian relays on critical alerts</span>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem" }}>
              <input
                type="checkbox"
                checked={settings.retainEvidenceMetadata}
                onChange={(e) => setSettings({ ...settings, retainEvidenceMetadata: e.target.checked })}
              />
              <span>Retain incident evidence metadata for cybercrime reporting</span>
            </label>

            {saveError && <ServiceNotice tone="danger" title="Save failed" detail={saveError} />}
            {saveMessage && <ServiceNotice tone="neutral" title="Saved" detail={saveMessage} />}

            <Button type="submit" loading={saving} disabled={!endpointAvailable} style={{ alignSelf: "flex-start" }}>
              {endpointAvailable ? "Save preferences" : "Backend settings endpoint required to save"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
